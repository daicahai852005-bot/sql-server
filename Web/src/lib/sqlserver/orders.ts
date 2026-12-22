
import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { CheckoutRequest, CheckoutResult, CustomerOrder, LineSummary, OrderItemInput } from "@/lib/ordering/model";
import { configurationKey, estimateLine, totalLines } from "@/lib/ordering/model";
import { recipeQuantities, sessionByHash, sqlCatalog, type SqlConnection } from "./catalog";
import { rows, pool, SqlRule, transaction } from "./db";
import { readPayOsState } from "./payos-intent";

type Used = { amount: bigint; unit: string; version: number };
type Frozen = { item: OrderItemInput; summary: LineSummary; stock: Map<string, Used>; base: string; delta: string };
type Existing = { id: string; requestHash: string };
type PaymentTotals = { charged: string; refunded: string; waiting: boolean; failed: boolean };
const digest = (raw: string) => createHash("sha256").update(raw).digest("hex");
const uuid = () => randomUUID();
const code = () => "H-" + uuid().replaceAll("-", "").slice(0, 16).toUpperCase();

export function decimalMicros(micros: bigint) {
  return (micros / BigInt(1000000)).toString() + "." + (micros % BigInt(1000000)).toString().padStart(6, "0");
}

// A checkout reads recipes (including ingredients) before reserving stock.
// Queue before taking a connection: otherwise concurrent lock waits can occupy
// all native ODBC workers while the lock holder still needs one to commit.
const holds = globalThis as typeof globalThis & { bienReservationTail?: Promise<void> };

function reservationTransaction<T>(run: (db: SqlConnection) => Promise<T>): Promise<T> {
  const previous = holds.bienReservationTail ?? Promise.resolve();
  const next = previous.then(() => transaction(async (db) => {
    // Also coordinate independent API processes using the same database.
    // SQL Server releases this lock on commit or rollback, including errors.
    await rows(db, `
      DECLARE @result int;
      EXEC @result = sys.sp_getapplock @Resource=N'BienCoffee:reservations',
        @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;
      IF @result < 0 THROW 50005,'RESERVATION_LOCK_FAILED',1;`);
    return run(db);
  }));
  // Only the caller receives its result. A rejected cart must not stall the queue.
  holds.bienReservationTail = next.then(() => undefined, () => undefined);
  return next;
}

export async function releaseSqlHolds() {
  await reservationTransaction(async (db) => {
    await rows(db, `
      DECLARE @expired TABLE(id uniqueidentifier PRIMARY KEY);
      UPDATE o SET status='CANCELLED',updated_at=SYSDATETIMEOFFSET()
      OUTPUT inserted.id INTO @expired
      FROM dbo.orders o
      WHERE o.source='QR' AND o.status IN ('PENDING','ACCEPTED')
        AND o.reservation_expires_at<=SYSDATETIMEOFFSET()
        AND NOT EXISTS (SELECT 1 FROM dbo.payments p WHERE p.order_id=o.id AND p.kind='CHARGE' AND p.status='CONFIRMED');
      UPDATE i SET reserved=i.reserved-x.qty,updated_at=SYSDATETIMEOFFSET()
      FROM dbo.ingredients i JOIN (
        SELECT r.ingredient_id,SUM(r.qty) qty
        FROM dbo.reservations r JOIN @expired e ON e.id=r.order_id WHERE r.status='HELD'
        GROUP BY r.ingredient_id) x ON x.ingredient_id=i.id;
      UPDATE r SET status='RELEASED',updated_at=SYSDATETIMEOFFSET()
      FROM dbo.reservations r JOIN @expired e ON e.id=r.order_id WHERE r.status='HELD';
      INSERT dbo.audit_logs(action,entity,entity_id)
        SELECT N'QR_RESERVATION_EXPIRED',N'orders',id FROM @expired;`);
  });
}

function addStock(stock: Map<string, Used>, id: string, addition: Used) {
  if (addition.amount <= BigInt(0)) return;
  const old = stock.get(id);
  stock.set(id, { ...addition, amount: (old?.amount ?? BigInt(0)) + addition.amount });
}

async function freezeCart(db: SqlConnection, items: OrderItemInput[]) {
  const { menu, recipes, choices } = await sqlCatalog(db);
  const { quantities, toppings } = await recipeQuantities(db);
  const totals = new Map<string, Used>();
  const lines: Frozen[] = items.map((item) => {
    const product = menu.products.find((entry) => entry.id.toLowerCase() === item.productId.toLowerCase());
    if (!product?.available) throw new SqlRule("PRODUCT_UNAVAILABLE");
    const variant = product.variants.find(({ id }) => id.toLowerCase() === item.variantId?.toLowerCase());
    if (item.variantId && !variant?.available) throw new SqlRule("INVALID_OPTION");
    const recipe = recipes.find(({ productId, variantId }) => productId === product.id && variantId === (variant?.id ?? null))
      ?? recipes.find(({ productId, variantId }) => productId === product.id && variantId === null);
    if (!recipe) throw new SqlRule("RECIPE_UNAVAILABLE");
    const swaps = new Map<string, bigint>();
    for (const kind of ["sugar", "ice"] as const) {
      if (item[kind] === "DEFAULT") continue;
      const change = choices.find((choice) => choice.recipeId === recipe.id && choice.kind === kind && choice.choice === item[kind]);
      if (!change || swaps.has(change.ingredientId)) throw new SqlRule("INVALID_OPTION");
      swaps.set(change.ingredientId, BigInt(change.amount));
    }

    const stock = new Map<string, Used>();
    for (const line of quantities.filter((entry) => entry.recipeId === recipe.id)) {
      const amount = (swaps.get(line.ingredientId) ?? BigInt(line.amount)) * BigInt(item.quantity);
      addStock(stock, line.ingredientId, { amount, unit: line.unit, version: line.version });
    }
    for (const entry of item.toppings) {
      const topping = product.toppings.find(({ id }) => id.toLowerCase() === entry.id);
      if (!topping?.available) throw new SqlRule("INVALID_OPTION");
      for (const line of toppings.filter((value) => value.recipeId === topping.id)) {
        addStock(stock, line.ingredientId, { amount: BigInt(line.amount) * BigInt(entry.quantity * item.quantity),
          unit: line.unit, version: line.version });
      }
    }

    if (stock.size === 0) throw new SqlRule("RECIPE_UNAVAILABLE");
    for (const [id, value] of stock) addStock(totals, id, value);
    const normalized = { ...item, productId: product.id, variantId: variant?.id ?? null,
      toppings: item.toppings.map((topping) => ({
        ...topping, id: product.toppings.find((entry) => entry.id.toLowerCase() === topping.id)!.id,
      })),
    };
    return { item: normalized, summary: estimateLine(product, normalized), stock, base: product.price, delta: variant?.price ?? "0" };
  });
  return { lines, totals };
}

export async function sqlCheckout(hash: string, input: CheckoutRequest): Promise<CheckoutResult> {
  await releaseSqlHolds();
  return reservationTransaction<CheckoutResult>(async (db) => {
    const session = await sessionByHash(hash, db, true);
    if (!session || session.id.toLowerCase() !== input.sessionId.toLowerCase()
      || !session.active || session.closed || !session.valid) throw new SqlRule("INVALID_SESSION");
    const canonical = input.items.map((item) => ({ key: configurationKey(item), quantity: item.quantity }))
      .sort((a, b) => a.key.localeCompare(b.key) || a.quantity - b.quantity);
    const requestHash = digest(JSON.stringify(canonical));
    const [old] = await rows<Existing>(db,
      "SELECT CONVERT(varchar(36),id) id,request_hash requestHash FROM dbo.orders WHERE session_id=@session AND idempotency_key=@key",
      { session: session.id, key: input.key.toLowerCase() });
    if (old) {
      if (old.requestHash !== requestHash) throw new SqlRule("IDEMPOTENCY_CONFLICT");
      return { kind: "order", order: await readSqlOrder(db, old.id) };
    }

    const { lines, totals } = await freezeCart(db, input.items);
    const summary = lines.map((line) => line.summary);
    const total = totalLines(summary);
    if (BigInt(total) === BigInt(0)) throw new SqlRule("POSITIVE_ORDER_TOTAL_REQUIRED");
    if (BigInt(total) > BigInt(1000000000000000)) throw new SqlRule("PRICE_LIMIT");
    for (const [id, requirement] of [...totals.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const [current] = await rows<{ enough: boolean }>(db, `
        SELECT CAST(CASE WHEN active=1 AND on_hand-reserved >= CONVERT(decimal(18,6),@qty) THEN 1 ELSE 0 END AS bit) enough
        FROM dbo.ingredients WITH (UPDLOCK,HOLDLOCK) WHERE id=@id`, { id, qty: decimalMicros(requirement.amount) });
      if (!current?.enough) throw new SqlRule("OUT_OF_STOCK");
    }

    const quote = digest(JSON.stringify({
      sessionId: session.id, requestHash, summary, total,
      stock: lines.map(({ stock }) => [...stock.entries()].sort(([a], [b]) => a.localeCompare(b))
        .map(([id, req]) => [id, req.amount.toString(), req.version])),
    }));
    if (input.quote !== quote) return { kind: "quote", quote: { id: quote, table: session.code, total, lines: summary } };

    const order = uuid();
    await rows(db, `
      INSERT dbo.orders(id,code,table_id,session_id,source,total,idempotency_key,request_hash,reservation_expires_at,table_code_snapshot)
      VALUES (@id,@code,@table,@session,N'QR',@total,@key,@hash,DATEADD(minute,15,SYSDATETIMEOFFSET()),@tableCode)`,
      { id: order, code: code(), table: session.tableId, session: session.id, total, key: input.key.toLowerCase(),
        hash: requestHash, tableCode: session.code });
    for (const line of lines) {
      const id = uuid();
      const { summary: snap, item } = line;
      await rows(db, `
        INSERT dbo.order_items(id,order_id,product_id,name_snapshot,variant_snapshot,unit_price,qty,note,
          sugar,ice,line_total,base_price_snapshot,size_delta_snapshot)
        VALUES (@id,@order,@product,@name,@variant,@unit,@quantity,@note,@sugar,@ice,@lineTotal,@base,@delta)`,
        { id, order, product: item.productId, name: snap.name, variant: snap.variant, unit: snap.unitPrice,
          quantity: snap.quantity, note: snap.note, sugar: snap.sugar, ice: snap.ice, lineTotal: snap.lineTotal,
          base: line.base, delta: line.delta });
      for (const [index, topping] of snap.toppings.entries()) {
        await rows(db, `
          INSERT dbo.order_item_toppings(order_item_id,topping_id,name_snapshot,price_snapshot,qty)
          VALUES (@line,@topping,@name,@price,@quantity)`, { line: id, topping: item.toppings[index].id, ...topping });
      }
      for (const [ingredient, need] of line.stock) {
        await rows(db, `
          INSERT dbo.order_recipe_snapshots(order_item_id,ingredient_id,quantity,unit,recipe_version)
          VALUES (@line,@ingredient,@quantity,@unit,@version)`,
          { line: id, ingredient, quantity: decimalMicros(need.amount), unit: need.unit, version: need.version });
      }
    }
    for (const [id, requirement] of totals) {
      await rows(db, `
        UPDATE dbo.ingredients SET reserved=reserved+CONVERT(decimal(18,6),@qty) WHERE id=@id;
        INSERT dbo.reservations(order_id,ingredient_id,qty,status) VALUES (@order,@id,@qty,N'HELD');`,
        { id, order, qty: decimalMicros(requirement.amount) });
    }
    return { kind: "order", order: await readSqlOrder(db, order) };
  });
}

export async function paymentTotals(db: SqlConnection, id: string) {
  const [totals] = await rows<PaymentTotals>(db, `
    SELECT CONVERT(varchar(25),COALESCE(SUM(CASE WHEN status='CONFIRMED' AND kind='CHARGE' THEN amount ELSE 0 END),0)) charged,
      CONVERT(varchar(25),COALESCE(SUM(CASE WHEN status='CONFIRMED' AND kind='REFUND' THEN amount ELSE 0 END),0)) refunded,
      CAST(COALESCE(MAX(CASE WHEN status='PENDING' THEN 1 ELSE 0 END),0) AS bit) waiting,
      CAST(COALESCE(MAX(CASE WHEN status='FAILED' THEN 1 ELSE 0 END),0) AS bit) failed
    FROM dbo.payments WHERE order_id=@id`, { id });
  return totals;
}

export async function readSqlOrder(db: SqlConnection, id: string): Promise<CustomerOrder> {
  const [order] = await rows<Omit<CustomerOrder, "lines" | "paymentStatus">>(db, `
    SELECT CONVERT(varchar(36),id) id,code,table_code_snapshot [table],CONVERT(varchar(24),total) total,status,
      CONVERT(varchar(35),created_at,127) createdAt,CONVERT(varchar(35),updated_at,127) updatedAt,
      CONVERT(varchar(35),reservation_expires_at,127) reservationExpiresAt
    FROM dbo.orders WHERE id=@id`, { id });
  if (!order) throw new SqlRule("ORDER_NOT_FOUND");
  const lines = await rows<Omit<LineSummary, "toppings"> & { id: string }>(db, `
    SELECT CONVERT(varchar(36),id) id, name_snapshot name,variant_snapshot variant,qty quantity,
      note,sugar,ice,CONVERT(varchar(24),unit_price) unitPrice,CONVERT(varchar(24),line_total) lineTotal
    FROM dbo.order_items WHERE order_id=@id ORDER BY created_at,id`, { id });
  const toppings = await rows<LineSummary["toppings"][number] & { lineId: string }>(db, `
    SELECT CONVERT(varchar(36),t.order_item_id) lineId,t.name_snapshot name,
      CONVERT(varchar(24),t.price_snapshot) price,t.qty quantity
    FROM dbo.order_item_toppings t JOIN dbo.order_items i ON i.id=t.order_item_id WHERE i.order_id=@id`, { id });
  const totals = await paymentTotals(db, id);
  const payOs = await readPayOsState(db, id);
  const charged = BigInt(totals.charged), refunded = BigInt(totals.refunded);
  const paymentStatus = refunded > BigInt(0) ? (refunded === charged ? "REFUNDED" : "PARTIALLY_REFUNDED") :
    charged === BigInt(order.total) && charged > BigInt(0) ? "PAID" : totals.waiting ? "PENDING" : totals.failed ? "FAILED" : "UNPAID";
  const [request] = await rows<{ cashRequested: boolean }>(db,
    "SELECT CAST(CASE WHEN cash_requested_at IS NULL THEN 0 ELSE 1 END AS bit) cashRequested FROM dbo.orders WHERE id=@id", { id });
  const entries = await rows<NonNullable<CustomerOrder["payment"]>["entries"][number]>(db, `
    SELECT p.kind,p.method,p.status,p.simulated,CONVERT(varchar(24),p.amount) amount,p.reference,
      CONVERT(varchar(35),p.confirmed_at,127) at,v.code voucher
    FROM dbo.payments p LEFT JOIN dbo.cash_vouchers v ON v.payment_id=p.id
    WHERE p.order_id=@id AND p.status IN ('CONFIRMED','FAILED') ORDER BY p.created_at,p.id`, { id });
  const [invoice] = await rows<NonNullable<CustomerOrder["invoice"]>>(db, `
    SELECT code,CONVERT(varchar(35),issued_at,127) issuedAt,CONVERT(varchar(24),subtotal) subtotal,CONVERT(varchar(24),total) total
    FROM dbo.invoices WHERE order_id=@id`, { id });
  const transitions = await rows<{ status: CustomerOrder["status"]; at: string; expired: boolean }>(db, `
    SELECT COALESCE(JSON_VALUE(metadata,'$.to'),'CANCELLED') status,CONVERT(varchar(35),created_at,127) at,
      CAST(CASE WHEN action='QR_RESERVATION_EXPIRED' THEN 1 ELSE 0 END AS bit) expired
    FROM dbo.audit_logs WHERE entity='orders' AND entity_id=@id AND action IN ('ORDER_TRANSITION','QR_RESERVATION_EXPIRED')
    ORDER BY created_at,id`, { id });
  return { ...order, paymentStatus, payment: { cashRequested: request?.cashRequested ?? false, entries,
    payOsPending: payOs.pending, payOsReview: payOs.review }, invoice: invoice ?? null,
    timeline: [{ status: "PENDING", at: order.createdAt }, ...transitions], lines: lines.map(({ id: lineId, ...line }) => ({
    ...line, toppings: toppings.filter((entry) => entry.lineId === lineId).map(({ name, price, quantity }) => ({ name, price, quantity })),
  })) };
}

export async function trackSqlOrder(hash: string, id: string) {
  await releaseSqlHolds();
  const db = await pool();
  if (!(await rows(db, `
    SELECT TOP(1) o.id FROM dbo.orders o JOIN dbo.table_sessions s ON s.id=o.session_id
      JOIN dbo.dining_tables t ON t.id=s.table_id
    WHERE o.id=@id AND s.token_hash=@hash AND o.source='QR'
      AND s.closed_at IS NULL AND s.expires_at>SYSDATETIMEOFFSET() AND t.active=1`, { hash, id })).length) throw new SqlRule("ORDER_NOT_FOUND");
  return readSqlOrder(db, id);
}
