import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

test("Phase 10 settlement, immutable adjustments and accounting reconciliation", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());
  for (const file of ["seed.sql", "seed_phase61_customization.sql", "stock_phase61_customization.sql"]) {
    await db.exec(await readFile(new URL("../../supabase/" + file, import.meta.url), "utf8"));
  }
  const employees = {};
  for (const role of ["ADMIN", "MANAGER", "CASHIER", "STAFF", "WAREHOUSE", "ACCOUNTANT", "INACTIVE"]) {
    const id = randomUUID();
    employees[role] = id;
    await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())", [id]);
    await db.query("insert into public.profiles(id,full_name,role,active) values($1,$2,$3,$4)",
      [id, role, role === "INACTIVE" ? "ADMIN" : role, role !== "INACTIVE"]);
  }
  async function call(role, name, args, anonymous = false) {
    return db.transaction(async (tx) => {
      await tx.exec(employees[role] ? "set local role authenticated"
        : role === "customer" ? "set local role service_role" : "set local role anon");
      await tx.query("select set_config('request.jwt.claims',$1,true)",
        [JSON.stringify({ sub: employees[role], is_anonymous: anonymous })]);
      const placeholders = args.map((_, i) => "$" + (i+1)).join(", ");
      return (await tx.query(`select public.${name}(${placeholders}) value`, args)).rows[0].value;
    });
  }
  const { rows: [{ day }] } = await db.query("select ((now() at time zone 'Asia/Ho_Chi_Minh')::date)::text as day");
  const read = (role, section, mode = "actual", id = null, from = day, to = from, page = 1) =>
    call(role, "phase10_accounting_read", [section, from, to, mode, page, id]);
  const move = (role, id, from, to) => call(role, "phase7_transition", [id, from, to, null]);
  const refund = (role, order, charge, key, amount, remaining, cancel = false) =>
    call(role, "phase8_refund", [order.id, charge, key, amount, remaining, "Xử lý đồ uống thử nghiệm", cancel]);
  const { rows: [{ product, variant, topping, supplier, coffee }] } = await db.query(`
    select p.id product, v.id variant,
    (select id from public.toppings where name='Thạch cà phê') topping,
    (select id from public.suppliers where code='DEMO-NCC') supplier,
    (select id from public.ingredients where code='CF') coffee
    from public.products p join public.product_variants v on v.product_id=p.id
    where p.name='Cà phê sữa' and v.name='L'`);
  async function postCoffee(qty, price) {
    const receipt = randomUUID();
    await call("WAREHOUSE", "phase9_inventory_write", ["savePurchase", { id: receipt, revision: 0, supplierId: supplier,
      items: [{ ingredientId: coffee, quantity: qty, unit: "g", unitPrice: price }] }]);
    await call("WAREHOUSE", "phase9_inventory_write", ["postPurchase", { id: receipt, revision: 1 }]);
    return (await db.query("select code from public.purchase_receipts where id=$1", [receipt])).rows[0].code;
  }
  const receiptCode = await postCoffee("500", "400");
  const hash = "a".repeat(64);
  const { rows: [{ id: session }] } = await db.query(`
    insert into public.table_sessions(table_id,token_hash,expires_at)
    select id,$1,now()+interval '1 hour' from public.dining_tables where code='B09' returning id`, [hash]);

  async function place() {
    const item = { productId: product, variantId: variant, quantity: 1, toppings: [{ id: topping, quantity: 1 }],
      sugar: "DEFAULT", ice: "DEFAULT", note: "Để riêng ống hút" };
    const key = randomUUID();
    const checkout = (quote) => call("customer", "phase6_checkout", [hash, session, key, [item], quote]);
    return (await checkout((await checkout(null)).quote.id)).order;
  }
  async function pay(order, cash = false) {
    if (cash) {
      await call("customer", "phase8_customer_payment", [hash, order.id, null, "REQUEST_CASH"]);
      await call("CASHIER", "phase8_confirm_cash", [order.id, randomUUID()]);
    } else await call("customer", "phase8_customer_payment", [hash, order.id, randomUUID(), "QR_SUCCESS"]);
    return (await db.query("select id from public.payments where order_id=$1 and kind='CHARGE'", [order.id])).rows[0].id;
  }
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  async function facts(order) {
    return one(`select o.status,
      (select count(*)::int from public.invoices i where i.order_id=o.id) invoices,
      (select coalesce(jsonb_object_agg(e.kind,e.amount::text),'{}') from public.accounting_events e where order_id=o.id) events,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id where p.order_id=o.id and v.direction='IN') receipts,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id where p.order_id=o.id and v.direction='OUT') refunds,
      (select count(*)::int from public.stock_movements m where m.order_id=o.id) moves,
      (select count(*)::int from public.audit_logs a where a.entity='orders' and a.entity_id=o.id and a.metadata->>'to'='COMPLETED') completed
      from public.orders o where o.id=$1`, [order.id]);
  }
  const balances = async (order) => (await db.query(`select i.code,i.on_hand,i.reserved,i.avg_cost,r.qty,r.status
    from public.reservations r join public.ingredients i on i.id=r.ingredient_id
    where r.order_id=$1 order by i.code`, [order.id])).rows;
  async function forceAuditFailure(condition) {
    await db.exec(`create function public.phase10_test_failure() returns trigger language plpgsql as $$
      begin if ${condition} then raise exception 'forced rollback'; end if; return new; end $$;
      create trigger phase10_test_failure before insert on public.audit_logs
      for each row execute function public.phase10_test_failure()`);
  }
  const restoreAudit = () => db.exec("drop trigger phase10_test_failure on public.audit_logs; drop function public.phase10_test_failure()");
  const order = await place();
  const charge = await pay(order);

  await t.test("B09 equivalent reaches 50,000 revenue, 19,883 frozen COGS and 30,117 gross profit once", async () => {
    assert.equal(order.total, "50000");
    assert.deepEqual(await facts(order), { status: "PENDING", invoices: 0, events: {}, receipts: 1, refunds: 0, moves: 0, completed: 0 });
    await move("STAFF", order.id, "PENDING", "ACCEPTED");
    await assert.rejects(move("ADMIN", order.id, "ACCEPTED", "COMPLETED"), /INVALID_TRANSITION/);
    await move("STAFF", order.id, "ACCEPTED", "PREPARING");
    await move("STAFF", order.id, "PREPARING", "READY");
    await move("STAFF", order.id, "READY", "SERVED");
    assert.deepEqual(await facts(order), { status: "SERVED", invoices: 0, events: {}, receipts: 1, refunds: 0, moves: 8, completed: 0 });
    assert.deepEqual([...(await balances(order)).map((row) => row.status)], Array(8).fill("CONSUMED"));
    assert.equal((await one("select coffee_private.phase9_frozen_issue_cost($1)::text cost", [order.id])).cost, "19883");
    const before = await read("MANAGER", "profit", "demo");
    assert.deepEqual([before.summary.revenue, before.summary.cogs, before.summary.collected], ["0", "0", "50000"]);
    assert.equal((await read("ACCOUNTANT", "profit")).summary.collected, "0");
    await postCoffee("50", "600");
    const inventory = await balances(order);
    assert.notEqual(inventory.find((row) => row.code === "CF").avg_cost, "266.66666667");
    await db.query("update public.products set name='Tên hiện tại', base_price=60000 where id=$1", [product]);

    for (const role of ["CASHIER", "WAREHOUSE", "ACCOUNTANT", "INACTIVE", "anon", "customer"]) {
      await assert.rejects(move(role, order.id, "SERVED", "COMPLETED"), { code: "42501" });
    }
    await forceAuditFailure("new.action='ORDER_TRANSITION' and new.metadata->>'to'='COMPLETED'");
    await assert.rejects(move("STAFF", order.id, "SERVED", "COMPLETED"), /forced rollback/);
    await restoreAudit();
    assert.deepEqual(await facts(order), { status: "SERVED", invoices: 0, events: {}, receipts: 1, refunds: 0, moves: 8, completed: 0 });

    assert.equal(await move("STAFF", order.id, "SERVED", "COMPLETED"), "COMPLETED");
    assert.equal(await move("STAFF", order.id, "SERVED", "COMPLETED"), "COMPLETED");
    assert.equal(await move("MANAGER", order.id, "SERVED", "COMPLETED"), "COMPLETED");
    assert.deepEqual(await facts(order), { status: "COMPLETED", invoices: 1, events: { COGS: "19883", REVENUE: "50000" },
      receipts: 1, refunds: 0, moves: 8, completed: 1 });
    assert.deepEqual(await balances(order), inventory);
    const report = await read("ACCOUNTANT", "profit", "demo");
    assert.deepEqual([report.summary.revenue, report.summary.cogs, report.summary.grossProfit], ["50000", "19883", "30117"]);
    assert.equal(report.rows.find((row) => row.kind === "COGS").relatedCode.split(", ").length, 8);
    const [invoice] = (await read("CASHIER", "invoices", "demo")).rows;
    const detail = await read("CASHIER", "invoices", "demo", invoice.id);
    assert.equal(detail.invoice.total, "50000");
    assert.deepEqual([detail.lines[0].name, detail.lines[0].variant, detail.lines[0].unitPrice,
      detail.lines[0].lineTotal, detail.lines[0].note], ["Cà phê sữa", "L", "45000", "50000", "Để riêng ống hút"]);
    assert.deepEqual(detail.lines[0].toppings, [{ name: "Thạch cà phê", price: "5000", quantity: 1 }]);
    assert.equal((await call("customer", "phase6_track_order", [hash, order.id])).invoice.code, invoice.code);
    assert.equal(await call("customer", "phase6_track_order", ["b".repeat(64), order.id]), null);
    await assert.rejects(db.query("update public.invoices set total=1 where id=$1", [invoice.id]), /immutable/);
  });

  await t.test("refunds after completion adjust revenue and cash with immutable invoice and COGS", async () => {
    const inventory = await balances(order);
    const invoice = (await read("ACCOUNTANT", "invoices", "demo")).rows[0];
    const original = await read("ACCOUNTANT", "invoices", "demo", invoice.id);
    const key = randomUUID();
    await assert.rejects(refund("STAFF", order, charge, key, "10000", "50000"), { code: "42501" });
    await assert.rejects(refund("CASHIER", order, charge, key, "50001", "50000"), /REFUND_LIMIT/);
    await assert.rejects(refund("ADMIN", order, charge, key, "50000", "50000", true), /REFUND_BLOCKED/);
    await forceAuditFailure("new.action='REVENUE_ADJUSTED'");
    await assert.rejects(refund("CASHIER", order, charge, key, "10000", "50000"), /forced rollback/);
    await restoreAudit();
    assert.equal((await facts(order)).refunds, 0);
    const partial = await refund("CASHIER", order, charge, key, "10000", "50000");
    assert.deepEqual(await refund("CASHIER", order, charge, key, "10000", "50000"), partial);
    await assert.rejects(refund("ADMIN", order, charge, randomUUID(), "5000", "50000"), /REFUND_BALANCE_CHANGED/);
    const refreshed = await read("ACCOUNTANT", "profit", "demo");
    assert.deepEqual([refreshed.summary.adjustments, refreshed.summary.netRevenue, refreshed.summary.cogs, refreshed.summary.grossProfit,
      refreshed.summary.refunded], ["10000", "40000", "19883", "20117", "10000"]);

    const full = await refund("ADMIN", order, charge, randomUUID(), "40000", "40000");
    const { invoice: unchanged, adjustments } = await read("ACCOUNTANT", "invoices", "demo", invoice.id);
    assert.deepEqual(unchanged, original.invoice);
    assert.equal(adjustments.length, 2);
    assert.deepEqual(new Set(adjustments.map((row) => row.voucher)), new Set([partial.voucher, full.voucher]));
    assert.deepEqual(await facts(order), { status: "COMPLETED", invoices: 1, events: { COGS: "19883", REVENUE: "50000" },
      receipts: 1, refunds: 2, moves: 8, completed: 1 });
    assert.deepEqual(await balances(order), inventory);
    assert.equal((await call("customer", "phase6_track_order", [hash, order.id])).paymentStatus, "REFUNDED");
    assert.equal((await read("ACCOUNTANT", "profit")).summary.refunded, "0");
  });

  await t.test("cancellation after issue records waste, while cancellation before issue releases HELD", async () => {
    const prepared = await place();
    const payment = await pay(prepared);
    await move("STAFF", prepared.id, "PENDING", "ACCEPTED");
    await move("STAFF", prepared.id, "ACCEPTED", "PREPARING");
    await move("MANAGER", prepared.id, "PREPARING", "READY");
    const original = await balances(prepared);
    const issue = (await one("select coffee_private.phase9_frozen_issue_cost($1)::text cost", [prepared.id])).cost;
    assert.equal((await facts(prepared)).events.WASTE, undefined);
    await assert.rejects(refund("CASHIER", prepared, payment, randomUUID(), prepared.total, prepared.total, true), { code: "42501" });
    await assert.rejects(refund("MANAGER", prepared, payment, randomUUID(), "1", prepared.total), /REFUND_NEEDS_CANCELLATION/);
    const key = randomUUID();
    const confirmed = await refund("MANAGER", prepared, payment, key, prepared.total, prepared.total, true);
    assert.deepEqual(await refund("MANAGER", prepared, payment, key, prepared.total, prepared.total, true), confirmed);
    assert.deepEqual(await facts(prepared), { status: "CANCELLED", invoices: 0, events: { WASTE: issue },
      receipts: 1, refunds: 1, moves: 8, completed: 0 });
    assert.deepEqual(await balances(prepared), original);
    const audit = await one("select metadata from public.audit_logs where entity_id=$1 and metadata->>'to'='CANCELLED'", [prepared.id]);
    assert.deepEqual([audit.metadata.reservationStatus, String(audit.metadata.waste)], ["CONSUMED", issue]);

    const unprepared = await place();
    const cash = await pay(unprepared, true);
    const held = await balances(unprepared);
    await refund("ADMIN", unprepared, cash, randomUUID(), unprepared.total, unprepared.total, true);
    assert.deepEqual(await facts(unprepared), { status: "CANCELLED", invoices: 0, events: {},
      receipts: 1, refunds: 1, moves: 0, completed: 0 });
    const released = await balances(unprepared);
    for (const [index, row] of released.entries()) {
      assert.deepEqual([row.status, row.on_hand, row.reserved], ["RELEASED", held[index].on_hand, "0.000000"]);
    }
    const [actual, demo] = await Promise.all([read("MANAGER", "profit"), read("ACCOUNTANT", "profit", "demo")]);
    assert.deepEqual([actual.summary.collected, actual.summary.refunded, actual.summary.waste], [unprepared.total, unprepared.total, "0"]);
    assert.deepEqual([demo.summary.waste, demo.summary.cogs, demo.summary.netCollections], [issue, "19883", "0"]);
  });

  await t.test("expense accrual, cash disbursement and supplier spending stay separate; dates use Vietnam midnight", async () => {
    const key = randomUUID();
    const args = [key, "Điện nước", "12000", "2025-05-15", "Chi phí thử nghiệm"];
    for (const role of ["STAFF", "WAREHOUSE", "MANAGER", "CASHIER", "INACTIVE", "anon", "customer"]) {
      await assert.rejects(call(role, "phase10_record_expense", args), { code: "42501" });
    }
    await assert.rejects(call("ADMIN", "phase10_record_expense", args, true), { code: "42501" });
    assert.equal(await call("ACCOUNTANT", "phase10_record_expense", args), key);
    assert.equal(await call("ACCOUNTANT", "phase10_record_expense", args), key);
    await assert.rejects(call("ACCOUNTANT", "phase10_record_expense", [...args.slice(0, 4), "Nội dung khác"]), /ACCOUNTING_KEY_CONFLICT/);
    const expense = (await read("ACCOUNTANT", "expenses", "actual", null, "2025-05-15")).rows[0];
    assert.deepEqual([expense.code, expense.at, expense.amount], ["CP-" + key, "2025-05-14T17:00:00+00:00", "12000"]);
    assert.deepEqual((await read("ADMIN", "cash-payments")).rows.filter((row) => row.kind === "OPERATING_PAYMENT"), []);
    const payKey = randomUUID();
    const cashArgs = [payKey, "OPERATING_PAYMENT", expense.code, "8000"];
    await assert.rejects(call("MANAGER", "phase10_pay_document", cashArgs), { code: "42501" });
    const voucher = await call("ACCOUNTANT", "phase10_pay_document", cashArgs);
    assert.equal(await call("ACCOUNTANT", "phase10_pay_document", cashArgs), voucher);
    await assert.rejects(call("ACCOUNTANT", "phase10_pay_document", [randomUUID(), "OPERATING_PAYMENT", expense.code, "4001"]), /DISBURSEMENT_LIMIT/);
    await call("ACCOUNTANT", "phase10_pay_document", [randomUUID(), "SUPPLIER_PAYMENT", receiptCode, "10000"]);
    assert.equal((await one(`select count(*)::int n from public.cash_vouchers v join public.purchase_receipts p on p.id=v.receipt_id
      where p.code='DEMO61-RESTOCK'`)).n, 0);
    const current = await read("MANAGER", "profit");
    assert.deepEqual([current.summary.expenses, current.summary.operatingPayments, current.summary.supplierPayments, current.summary.netCash],
      ["0", "8000", "10000", "-18000"]);

    await db.exec(`insert into public.cash_vouchers(code,direction,category,amount,posted_at) values
      ('EARLY-UTC','IN','OTHER',1,'2025-05-14T16:59:59Z'),
      ('DAY-START','IN','OTHER',20,'2025-05-14T17:00:00Z'),
      ('DAY-END','OUT','OTHER',3,'2025-05-15T16:59:59Z'),
      ('NEXT-DAY','IN','OTHER',99,'2025-05-15T17:00:00Z'),
      ('LEGACY-DEMO','IN','DEMO_COLLECTION',800,'2025-05-14T17:00:00Z')`);
    const dayReport = await read("MANAGER", "profit", "actual", null, "2025-05-15");
    assert.deepEqual(new Set(dayReport.rows.map((row) => row.code)), new Set([expense.code, "DAY-START", "DAY-END"]));
    assert.deepEqual([dayReport.summary.expenses, dayReport.summary.netCash, dayReport.summary.profit], ["12000", "17", "-12000"]);
    assert.deepEqual((await read("ACCOUNTANT", "cash-receipts", "demo", null, "2025-05-15")).rows.map((row) => row.code), ["LEGACY-DEMO"]);
    for (const [role, section] of [["STAFF", "invoices"], ["CASHIER", "profit"], ["MANAGER", "cash-payments"],
      ["WAREHOUSE", "profit"], ["INACTIVE", "profit"], ["anon", "profit"], ["customer", "profit"]]) {
      await assert.rejects(read(role, section), { code: "42501" });
    }
    await assert.rejects(read("ADMIN", "profit", "actual", null, "2025-06-10", "2025-06-01"), /INVALID_ACCOUNTING_INPUT/);
    await db.exec(`insert into public.cash_vouchers(code,direction,category,amount,posted_at)
      select 'DAY-PAGE-' || n,'IN','OTHER',1,'2025-05-14T17:00:00Z' from generate_series(1, 30) n`);
    const reportPage = (page) => read("MANAGER", "profit", "actual", null, "2025-05-15", "2025-05-15", page);
    const [exportPage, opening, next] = await Promise.all([reportPage(0), reportPage(1), reportPage(2)]);
    assert.deepEqual([exportPage.rows.length, opening.rows.length, next.rows.length], [33, 30, 3]);
    assert.deepEqual([exportPage.hasMore, opening.hasMore, next.hasMore], [false, true, false]);
    assert.equal(opening.summary.netCash, "47");
    assert.deepEqual(exportPage.rows, [...opening.rows, ...next.rows]);
  });
});
