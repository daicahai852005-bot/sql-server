
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { DiningTable } from "@/lib/catalog/types";
import type { CustomerOrder } from "@/lib/ordering/model";
import type { StaffIdentity } from "./staff-auth";
import type { EmployeeRole } from "@/lib/auth/employee";
import { canReadOrderAmounts, canTransitionStaffOrder } from "./staff-access";
import { qrDestination } from "@/lib/catalog/admin";
import { pool, rows, SqlRule, transaction } from "./db";
import { paymentTotals, readSqlOrder, releaseSqlHolds } from "./orders";
import { readPayOsState } from "./payos-intent";
import { operationalRows } from "./test-archive";

type Table = Pick<DiningTable, "id" | "code" | "active">;
type SessionRow = { id: string; valid: boolean };
type SqlOrder = Pick<CustomerOrder, "id" | "code" | "status" | "total"> & { cashRequestedAt: string | null; expired: boolean };

export async function staffTables() {
  return rows<DiningTable>(await pool(), `
    SELECT CONVERT(varchar(36),t.id) id,t.code,t.active,CONVERT(varchar(36),s.id) sessionId,
      CONVERT(varchar(35),s.expires_at,127) expiresAt,
      CASE WHEN s.id IS NULL THEN 'closed' WHEN s.expires_at <= SYSDATETIMEOFFSET() THEN 'expired' ELSE 'open' END sessionStatus,
      (SELECT COUNT(*) FROM dbo.orders o WHERE o.table_id=t.id AND o.status='PENDING') pendingOrders,
      (SELECT COUNT(*) FROM dbo.orders o WHERE o.table_id=t.id AND o.status IN ('ACCEPTED','PREPARING','READY','SERVED')) activeOrders,
      (SELECT COUNT(*) FROM ${operationalRows("orders")} o WHERE o.table_id=t.id AND o.status='COMPLETED') completedOrders
    FROM ${operationalRows("dining_tables")} t LEFT JOIN dbo.table_sessions s ON s.table_id=t.id AND s.closed_at IS NULL ORDER BY t.code`);
}

export async function editSqlSession(staff: StaffIdentity, tableId: string, expected: string | null, action: "open" | "rotate" | "close") {
  const destination = action === "close" ? null : qrDestination(process.env.HIEN_QR_PUBLIC_ORIGIN);
  if (action !== "close" && !destination) throw new SqlRule("APP_URL_REQUIRED");
  await releaseSqlHolds();
  return transaction(async (db) => {
    const [table] = await rows<Table>(db, "SELECT id,code,active FROM dbo.dining_tables WITH (UPDLOCK,HOLDLOCK) WHERE id=@tableId", { tableId });
    if (!table?.active) throw new SqlRule("TABLE_UNAVAILABLE");
    const [session] = await rows<SessionRow>(db, `
      SELECT CONVERT(varchar(36),id) id,CAST(CASE WHEN expires_at>SYSDATETIMEOFFSET() THEN 1 ELSE 0 END AS bit) valid
      FROM dbo.table_sessions WITH (UPDLOCK,HOLDLOCK) WHERE table_id=@id AND closed_at IS NULL`, { id: tableId });
    if ((session?.id.toLowerCase() ?? null) !== (expected?.toLowerCase() ?? null)
      || (action === "open" && session?.valid) || (action !== "open" && !session)) throw new SqlRule("SESSION_CHANGED");
    if (session) {
      const locked = await rows(db, `
        SELECT TOP(1) id FROM dbo.orders WHERE session_id=@id AND status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED')`,
        { id: session.id });
      if (locked.length) throw new SqlRule("ACTIVE_ORDERS");
      await rows(db, "UPDATE dbo.table_sessions SET closed_at=SYSDATETIMEOFFSET() WHERE id=@id", { id: session.id });
    }
    await rows(db, "INSERT dbo.audit_logs(actor_id,action,entity,entity_id) VALUES (@actor,@action,N'dining_tables',@table)",
      { actor: staff.id, action: "SQL_QR_" + action.toUpperCase(), table: tableId });
    if (!destination) return { code: table.code, expiresAt: null, url: null };
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const [created] = await rows<{ expiresAt: string }>(db, `
      INSERT dbo.table_sessions(table_id,token_hash,expires_at)
      OUTPUT CONVERT(varchar(35),inserted.expires_at,127) expiresAt
      VALUES (@table,@token,DATEADD(hour,4,SYSDATETIMEOFFSET()))`, { table: tableId, token: tokenHash });
    const url = new URL("/api/menu/session", destination);
    url.searchParams.set("table", token);
    return { code: table.code, expiresAt: created.expiresAt, url: url.href };
  });
}

export async function staffOrders(role: EmployeeRole) {
  await releaseSqlHolds();
  const orders = await rows<{
    id: string; code: string; table: string; status: string; total: string; createdAt: string;
    cashRequested: boolean; quantity: number; simulatedPayment: boolean; paymentStatus: string;
  }>(
    await pool(), `
    SELECT CONVERT(varchar(36),o.id) id,o.code,o.table_code_snapshot [table],o.status,
      CONVERT(varchar(24),o.total) total,CONVERT(varchar(35),o.created_at,127) createdAt,
      CAST(CASE WHEN o.cash_requested_at IS NOT NULL THEN 1 ELSE 0 END AS bit) cashRequested,
      COALESCE((SELECT SUM(i.qty) FROM dbo.order_items i WHERE i.order_id=o.id),0) quantity,
      CAST(CASE WHEN EXISTS(SELECT 1 FROM dbo.payments p WHERE p.order_id=o.id AND p.status='CONFIRMED'
        AND p.kind='CHARGE' AND p.simulated=1) THEN 1 ELSE 0 END AS bit) simulatedPayment,
      CASE WHEN EXISTS(SELECT 1 FROM dbo.payments p WHERE p.order_id=o.id AND p.status='CONFIRMED' AND p.kind='REFUND') THEN 'REFUND'
           WHEN EXISTS(SELECT 1 FROM dbo.payments p WHERE p.order_id=o.id AND p.status='CONFIRMED' AND p.kind='CHARGE') THEN 'PAID'
           ELSE 'UNPAID' END paymentStatus
    FROM ${operationalRows("orders")} o WHERE o.source=N'QR' ORDER BY o.created_at DESC,o.code`);
  if (canReadOrderAmounts(role)) return orders;
  return orders.map(({ id, code, table, status, createdAt, quantity, paymentStatus }) =>
    ({ id, code, table, status, createdAt, quantity, paymentStatus }));
}

export async function lockedOrder(db: Parameters<typeof readSqlOrder>[0], id: string) {
  const [order] = await rows<SqlOrder>(db, `
    SELECT CONVERT(varchar(36),id) id,code,status,CONVERT(varchar(24),total) total,
      CONVERT(varchar(35),cash_requested_at,127) cashRequestedAt,
      CAST(CASE WHEN reservation_expires_at<=SYSDATETIMEOFFSET() THEN 1 ELSE 0 END AS bit) expired
    FROM dbo.orders WITH (UPDLOCK,HOLDLOCK) WHERE id=@id AND source=N'QR'`, { id });
  if (!order) throw new SqlRule("ORDER_NOT_FOUND");
  return order;
}

const nextStatus: Partial<Record<CustomerOrder["status"], CustomerOrder["status"]>> = {
  PENDING: "PREPARING", ACCEPTED: "PREPARING", PREPARING: "SERVED", READY: "SERVED", SERVED: "COMPLETED",
};

export async function startSqlPreparation(db: Parameters<typeof readSqlOrder>[0],
  order: Pick<SqlOrder, "id" | "status">, actor: string | null, reason: string) {
  const { id } = order;
  await rows(db, `
    IF NOT EXISTS(SELECT 1 FROM dbo.reservations WHERE order_id=@id AND status='HELD')
      OR EXISTS(SELECT 1 FROM dbo.reservations r JOIN dbo.ingredients i ON i.id=r.ingredient_id
        WHERE r.order_id=@id AND (r.status<>'HELD' OR r.qty>i.reserved OR r.qty>i.on_hand))
      THROW 50003,'STOCK_RESERVATION_MISMATCH',1;
    INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,order_id,event_key,actor_id)
      SELECT r.ingredient_id,N'OUT',-r.qty,i.avg_cost,@id,N'sql-issue:'+@id+N':'+CONVERT(varchar(36),i.id),@actor
      FROM dbo.reservations r JOIN dbo.ingredients i ON i.id=r.ingredient_id WHERE r.order_id=@id AND r.status='HELD';
    UPDATE i SET on_hand=i.on_hand-r.qty,reserved=i.reserved-r.qty,updated_at=SYSDATETIMEOFFSET()
      FROM dbo.ingredients i JOIN dbo.reservations r ON r.ingredient_id=i.id WHERE r.order_id=@id AND r.status='HELD';
    UPDATE dbo.reservations SET status='CONSUMED',updated_at=SYSDATETIMEOFFSET() WHERE order_id=@id AND status='HELD';`,
    { id, actor });
  await rows(db, "UPDATE dbo.orders SET status=N'PREPARING',updated_at=SYSDATETIMEOFFSET() WHERE id=@id", { id });
  await rows(db, `
    INSERT dbo.audit_logs(actor_id,action,entity,entity_id,metadata)
    VALUES (@actor,N'ORDER_TRANSITION',N'orders',@id,@metadata)`,
    { actor, id, metadata: JSON.stringify({ from: order.status, to: "PREPARING", reason }) });
}

export async function transitionSqlOrder(staff: StaffIdentity, id: string, expected: string, target: string, reason: string) {
  if (!canTransitionStaffOrder(staff.role, target)) throw new SqlRule("FORBIDDEN");
  await releaseSqlHolds();
  return transaction(async (db) => {
    const order = await lockedOrder(db, id);
    if (order.status === target && nextStatus[expected as CustomerOrder["status"]] === target) return readSqlOrder(db, id);
    if (order.status !== expected) throw new SqlRule("ORDER_CHANGED");
    const balance = await paymentTotals(db, id);
    const unpaid = BigInt(balance.charged) - BigInt(balance.refunded) !== BigInt(order.total);
    if (target === "CANCELLED") {
      if ((await readPayOsState(db, id)).pending) throw new SqlRule("PAYOS_PENDING");
      if (!reason || !["PENDING", "ACCEPTED"].includes(order.status) || BigInt(balance.charged) > BigInt(balance.refunded))
        throw new SqlRule("INVALID_TRANSITION");
      await rows(db, `
        UPDATE i SET reserved=i.reserved-r.qty FROM dbo.ingredients i JOIN dbo.reservations r ON i.id=r.ingredient_id
          WHERE r.order_id=@id AND r.status='HELD';
        UPDATE dbo.reservations SET status='RELEASED',updated_at=SYSDATETIMEOFFSET() WHERE order_id=@id AND status='HELD';`, { id });
    } else if (nextStatus[order.status] !== target) {
      throw new SqlRule("INVALID_TRANSITION");
    }
    if (target === "PREPARING") {
      if (unpaid) throw new SqlRule("PAYMENT_REQUIRED");
      await startSqlPreparation(db, order, staff.id, reason);
      return readSqlOrder(db, id);
    }

    if (target === "COMPLETED") {
      if (unpaid || balance.waiting) throw new SqlRule("COMPLETION_PAYMENT_REQUIRED");
      await rows(db, `
        DECLARE @cost bigint=(SELECT SUM(value) FROM dbo.stock_movements WHERE order_id=@id AND type=N'OUT');
        IF @cost IS NULL OR (SELECT SUM(line_total) FROM dbo.order_items WHERE order_id=@id) <> CONVERT(bigint,@total)
          THROW 50003,'STOCK_RESERVATION_MISMATCH',1;
        DECLARE @now datetimeoffset(6)=SYSDATETIMEOFFSET();
        UPDATE dbo.orders SET status=@status,updated_at=@now,completed_at=@now WHERE id=@id;
        INSERT dbo.invoices(code,order_id,subtotal,total,issued_at) VALUES (N'HD-'+@code,@id,@total,@total,@now);
        INSERT dbo.accounting_events(event_key,kind,amount,order_id,recognized_at)
          VALUES (N'sql-revenue:'+@id,N'REVENUE',@total,@id,@now),(N'sql-cogs:'+@id,N'COGS',@cost,@id,@now);`,
        { id, status: target, code: order.code, total: order.total });
    } else {
      await rows(db, "UPDATE dbo.orders SET status=@status,updated_at=SYSDATETIMEOFFSET() WHERE id=@id", { id, status: target });
    }
    await rows(db, `
      INSERT dbo.audit_logs(actor_id,action,entity,entity_id,metadata)
      VALUES (@actor,N'ORDER_TRANSITION',N'orders',@id,@metadata)`,
      { actor: staff.id, id, metadata: JSON.stringify({ from: order.status, to: target, reason }) });
    return readSqlOrder(db, id);
  });
}
