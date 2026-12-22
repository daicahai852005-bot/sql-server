
import "server-only";
import { randomUUID } from "node:crypto";
import type { CustomerPaymentInput, CustomerPaymentResult, PaymentMethod, PaymentReceipt } from "@/lib/ordering/payment-model";
import type { StaffIdentity } from "./staff-auth";
import { cashOperators, orderSupervisors } from "./staff-access";
import { sessionByHash, type SqlConnection } from "./catalog";
import { rows, SqlRule, transaction } from "./db";
import { paymentTotals, releaseSqlHolds } from "./orders";
import { lockedOrder, startSqlPreparation } from "./staff";
import { payOsEnabled } from "./payos-client";
import { readPayOsState } from "./payos-intent";

type Entry = PaymentReceipt & { id: string; operation: string | null };
type Charge = { id: string; method: PaymentMethod; remaining: string };
const paymentSelect = `
  SELECT CONVERT(varchar(36),p.id) id,p.operation,p.kind,p.method,p.status,p.simulated,
    CONVERT(varchar(24),p.amount) amount,p.reference,CONVERT(varchar(35),p.confirmed_at,127) at,v.code voucher
  FROM dbo.payments p LEFT JOIN dbo.cash_vouchers v ON v.payment_id=p.id`;

async function byKey(db: SqlConnection, order: string, key: string) {
  const [entry] = await rows<Entry>(db, paymentSelect + " WHERE p.order_id=@order AND p.idempotency_key=@key", { order, key });
  return entry;
}

export async function recordSqlPayment(db: SqlConnection, input: {
  order: string; key: string; operation: string; amount: string; method: PaymentMethod;
  actor?: string; original?: string; reason?: string; externalReference?: string;
}) {
  const { order, key, operation, amount, method, actor = null, original = null, reason = null } = input;
  const id = randomUUID();
  const suffix = id.replaceAll("-", "");
  const confirmed = operation !== "QR_FAILURE";
  const type = original ? "REFUND" : "CHARGE";
  await rows(db, `
    INSERT dbo.payments(id,order_id,kind,method,status,amount,reference,confirmed_at,actor_id,original_payment_id,idempotency_key,operation,reason)
    VALUES (@id,@order,@kind,@method,@status,@amount,@reference,
      CASE WHEN @confirmed=1 THEN SYSDATETIMEOFFSET() ELSE NULL END,@actor,@original,@key,@operation,@reason)`,
    { id, order, kind: type, method, status: confirmed ? "CONFIRMED" : "FAILED", amount,
      reference: input.externalReference ?? "PS-" + suffix, confirmed, actor, original, key, operation, reason });
  if (confirmed) {
    const category = original ? method === "CASH" ? "CUSTOMER_REFUND" : "DEMO_REFUND"
      : method === "CASH" || method === "PAYOS" ? "CUSTOMER_ADVANCE" : "DEMO_COLLECTION";
    await rows(db, `
      INSERT dbo.cash_vouchers(code,direction,category,amount,payment_id,actor_id)
      VALUES (@code,@direction,@category,@amount,@id,@actor)`,
      { code: (original ? "PC-" : "PT-") + suffix, direction: original ? "OUT" : "IN", category, amount, id, actor });
  }
  await rows(db, "INSERT dbo.audit_logs(actor_id,action,entity,entity_id,metadata) VALUES (@actor,@action,N'payments',@id,@meta)",
    { actor, action: original ? "PAYMENT_REFUNDED" : confirmed ? "PAYMENT_CONFIRMED" : "PAYMENT_FAILED",
      id, meta: JSON.stringify({ orderId: order, amount, reason }) });
  const [entry] = await rows<Entry>(db, paymentSelect + " WHERE p.id=@id", { id });
  return entry;
}

export async function customerSqlPayment(hash: string, id: string, input: CustomerPaymentInput & { key: string | null }): Promise<CustomerPaymentResult> {
  await releaseSqlHolds();
  return transaction(async (db) => {
    const session = await sessionByHash(hash, db, true);
    if (!session?.active || !session.valid || session.closed) throw new SqlRule("INVALID_SESSION");
    const order = await lockedOrder(db, id);
    const owned = await rows(db, "SELECT id FROM dbo.orders WHERE id=@id AND session_id=@session", { id, session: session.id });
    if (!owned.length) throw new SqlRule("ORDER_NOT_FOUND");
    if (BigInt(order.total) === BigInt(0)) throw new SqlRule("POSITIVE_ORDER_TOTAL_REQUIRED");

    const operation = input.method === "CASH" ? "REQUEST_CASH" : input.outcome === "success" ? "QR_SUCCESS" : "QR_FAILURE";
    const old = input.key && await byKey(db, id, input.key);
    if (old) {
      if (old.operation !== operation) throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return old;
    }
    if (!["PENDING", "ACCEPTED"].includes(order.status) || order.expired) throw new SqlRule("PAYMENT_NOT_ALLOWED");
    if (BigInt((await paymentTotals(db, id)).charged) > BigInt(0)) throw new SqlRule("ALREADY_PAID");
    if ((await readPayOsState(db, id)).pending) throw new SqlRule("PAYOS_PENDING");
    if (input.method === "DEMO_QR" && payOsEnabled()) throw new SqlRule("PAYMENT_CLOSED");
    if (input.method === "CASH") {
      await rows(db, "UPDATE dbo.orders SET cash_requested_at=COALESCE(cash_requested_at,SYSDATETIMEOFFSET()) WHERE id=@id", { id });
      return { cashRequested: true };
    }
    if (!input.key) throw new SqlRule("INVALID_PAYMENT");
    const payment = await recordSqlPayment(db, { order: id, key: input.key, operation, amount: order.total, method: "DEMO_QR" });
    if (payment.status === "CONFIRMED")
      await startSqlPreparation(db, order, null, "DEMO_QR_CONFIRMED");
    return payment;
  });
}

export async function staffSqlCash(staff: StaffIdentity, id: string, key: string) {
  if (!cashOperators.includes(staff.role)) throw new SqlRule("FORBIDDEN");
  await releaseSqlHolds();
  return transaction(async (db) => {
    const order = await lockedOrder(db, id);
    if (BigInt(order.total) === BigInt(0)) throw new SqlRule("POSITIVE_ORDER_TOTAL_REQUIRED");
    const previous = await byKey(db, id, key);
    if (previous) {
      if (previous.operation !== "CASH_CONFIRMED") throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return previous;
    }
    if (!["PENDING", "ACCEPTED"].includes(order.status) || order.expired || !order.cashRequestedAt)
      throw new SqlRule("PAYMENT_NOT_ALLOWED");
    if (BigInt((await paymentTotals(db, id)).charged) > BigInt(0)) throw new SqlRule("ALREADY_PAID");
    if ((await readPayOsState(db, id)).pending) throw new SqlRule("PAYOS_PENDING");
    const payment = await recordSqlPayment(db, { order: id, key, operation: "CASH_CONFIRMED", amount: order.total, method: "CASH", actor: staff.id });
    await startSqlPreparation(db, order, staff.id, "CASH_CONFIRMED");
    return payment;
  });
}

// The caller holds the order lock in the same transaction as the refund.
// Reverse the original quantities and costs even if the recipe or purchase price changed.
const restorePreparationStock = `
  DECLARE @now datetimeoffset(6)=SYSDATETIMEOFFSET();
  DECLARE @issued TABLE (
    ingredient_id uniqueidentifier PRIMARY KEY, qty decimal(18,6) NOT NULL, cost decimal(24,8) NOT NULL
  );
  INSERT @issued SELECT ingredient_id,-qty_signed,unit_cost_snapshot
    FROM dbo.stock_movements WHERE order_id=@id AND type=N'OUT';
  IF NOT EXISTS (SELECT 1 FROM @issued)
    OR EXISTS (SELECT 1 FROM dbo.stock_movements WHERE order_id=@id AND type=N'RETURN')
    OR EXISTS (SELECT 1 FROM @issued m FULL JOIN
      (SELECT ingredient_id,qty,status FROM dbo.reservations WHERE order_id=@id) r
      ON r.ingredient_id=m.ingredient_id
      WHERE m.ingredient_id IS NULL OR r.ingredient_id IS NULL OR r.status<>N'CONSUMED'
        OR m.qty<=0 OR m.qty<>r.qty OR m.cost<0)
    THROW 50003,'STOCK_RESERVATION_MISMATCH',1;

  INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,order_id,event_key,actor_id,posted_at,reason)
    SELECT ingredient_id,N'RETURN',qty,cost,@id,
      N'sql-return:'+CONVERT(varchar(36),@id)+N':'+CONVERT(varchar(36),ingredient_id),@actor,@now,N'Hoàn kho do hủy đơn'
    FROM @issued;
  UPDATE i SET avg_cost=CASE WHEN i.on_hand=0 OR i.avg_cost=m.cost THEN m.cost ELSE
      CONVERT(decimal(24,8),CONVERT(decimal(30,8),i.on_hand*i.avg_cost+m.qty*m.cost)
        /CONVERT(decimal(18,6),i.on_hand+m.qty)) END,
    on_hand=i.on_hand+m.qty,updated_at=@now
    FROM dbo.ingredients i JOIN @issued m ON i.id=m.ingredient_id;
  UPDATE dbo.reservations SET status=N'RELEASED',updated_at=@now WHERE order_id=@id AND status=N'CONSUMED';
`;

export async function refundSqlOrder(staff: StaffIdentity, id: string, key: string, amount: string, reason: string, cancel: boolean) {
  if (!orderSupervisors.includes(staff.role)) throw new SqlRule("FORBIDDEN");
  return transaction(async (db) => {
    const order = await lockedOrder(db, id);
    const operation = cancel ? "CANCEL_REFUND" : "REFUND";
    const previous = await byKey(db, id, key);
    if (previous) {
      if (previous.operation !== operation || (!cancel && previous.amount !== amount)) throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return previous;
    }
    const charges = await rows<Charge>(db, `
      SELECT CONVERT(varchar(36),p.id) id,p.method,CONVERT(varchar(24),p.amount-COALESCE((
        SELECT SUM(r.amount) FROM dbo.payments r WHERE r.original_payment_id=p.id AND r.kind='REFUND' AND r.status='CONFIRMED'
      ),0)) remaining
      FROM dbo.payments p WHERE p.order_id=@id AND p.kind='CHARGE' AND p.status='CONFIRMED'`, { id });
    const charge = charges[0];
    if (charges.length !== 1 || order.status === "CANCELLED" || (cancel && order.status === "COMPLETED") ||
      (!cancel && !["PENDING", "ACCEPTED", "COMPLETED"].includes(order.status))) throw new SqlRule("REFUND_NOT_ALLOWED");
    if (charge.method === "PAYOS") throw new SqlRule("PAYOS_REFUND_REVIEW");
    const refund = cancel ? charge.remaining : amount;
    if (BigInt(refund) <= BigInt(0) || BigInt(refund) > BigInt(charge.remaining) ||
      (!cancel && order.status !== "COMPLETED" && refund === charge.remaining)) throw new SqlRule("REFUND_AMOUNT");
    const entry = await recordSqlPayment(db, { order: id, key, operation, amount: refund, method: charge.method, actor: staff.id,
      original: charge.id, reason });
    if (order.status === "COMPLETED") {
      await rows(db, `
        DECLARE @adjustment uniqueidentifier=NEWID();
        INSERT dbo.invoice_adjustments(id,invoice_id,payment_id,amount,reason)
          SELECT @adjustment,id,@payment,@refund,@reason FROM dbo.invoices WHERE order_id=@id;
        IF @@ROWCOUNT<>1 THROW 50003,'INVOICE_NOT_ELIGIBLE',1;
        INSERT dbo.accounting_events(event_key,kind,amount,adjustment_id)
          VALUES (N'sql-refund:'+@payment,N'REVENUE_ADJUSTMENT',@refund,@adjustment);`,
        { id, refund, payment: entry.id, reason });
    }
    if (cancel) {
      const restore = order.status === "PREPARING";
      if (restore) await rows(db, restorePreparationStock, { id, actor: staff.id });
      await rows(db, `
        UPDATE i SET reserved=i.reserved-r.qty FROM dbo.ingredients i JOIN dbo.reservations r ON i.id=r.ingredient_id
          WHERE r.order_id=@id AND r.status='HELD';
        UPDATE dbo.reservations SET status='RELEASED' WHERE order_id=@id AND status='HELD';
        DECLARE @loss bigint=(SELECT SUM(value) FROM dbo.stock_movements WHERE order_id=@id AND type=N'OUT');
        IF @restore=0 AND @loss>0 INSERT dbo.accounting_events(event_key,kind,amount,order_id) VALUES (N'sql-waste:'+@id,N'WASTE',@loss,@id);
        UPDATE dbo.orders SET status=N'CANCELLED',updated_at=SYSDATETIMEOFFSET() WHERE id=@id;
        INSERT dbo.audit_logs(actor_id,action,entity,entity_id,metadata) VALUES (@actor,N'ORDER_TRANSITION',N'orders',@id,@meta);`,
        { id, actor: staff.id, restore, meta: JSON.stringify({ from: order.status, to: "CANCELLED", reason, stockReturned: restore }) });
    }
    return entry;
  });
}
