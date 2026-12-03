import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

test("Phase 8 payment, refund, and invoice transactions", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());
  await db.exec(await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8"));
  const roles = ["ADMIN", "MANAGER", "STAFF", "CASHIER", "WAREHOUSE", "ACCOUNTANT", "INACTIVE"];
  const actors = Object.fromEntries(roles.map((role) => [role, randomUUID()]));
  for (const [role, actor] of Object.entries(actors)) {
    await db.query("insert into auth.users(id,email_confirmed_at) values ($1,now())", [actor]);
    await db.query("insert into public.profiles(id,full_name,role,active) values ($1,$2,$3,$4)",
      [actor, role, role === "INACTIVE" ? "ADMIN" : role, role !== "INACTIVE"]);
  }
  function scoped(role, sql, args = []) {
    return db.transaction(async (tx) => {
      await tx.exec(actors[role] ? "set local role authenticated" : role === "anon" ? "set local role anon" : "set local role service_role");
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: actors[role] })]);
      return (await tx.query(sql, args)).rows[0]?.value;
    });
  }
  const { rows: [product] } = await db.query("select id, name, base_price::text from public.products where active");
  const item = { productId: product.id, variantId: null, quantity: 2, toppings: [], sugar: "DEFAULT", ice: "DEFAULT", note: "Ít ngọt" };
  const open = async (code, hash) => ({
    hash,
    id: (await db.query(`insert into public.table_sessions(table_id,token_hash,expires_at)
      select id,$1,now()+interval '4 hours' from public.dining_tables where code=$2 returning id`, [hash, code])).rows[0].id,
  });
  const session = await open("B01", "1".repeat(64));
  const other = await open("B02", "2".repeat(64));
  const place = async (qr = session, selection = item) => {
    const key = randomUUID();
    const checkout = (quote) => scoped("service_role", "select public.phase6_checkout($1,$2,$3,$4,$5) as value",
      [qr.hash, qr.id, key, [selection], quote]);
    return (await checkout((await checkout(null)).quote.id)).order;
  };
  const customer = (id, action, key = randomUUID(), qr = session, role = "service_role") =>
    scoped(role, "select public.phase8_customer_payment($1,$2,$3,$4) as value", [qr.hash, id, key, action]);
  const cash = (id, role, key = randomUUID()) =>
    scoped(role, "select public.phase8_confirm_cash($1,$2) as value", [id, key]);
  const refund = (id, charge, role, amount, remaining, cancel, key = randomUUID(), reason = "Khách thay đổi nhu cầu") =>
    scoped(role, "select public.phase8_refund($1,$2,$3,$4,$5,$6,$7) as value", [id, charge, key, amount, remaining, reason, cancel]);
  const track = (id, qr = session) => scoped("service_role", "select public.phase6_track_order($1,$2) as value", [qr.hash, id]);
  const detail = (id, role) => scoped(role, "select public.phase7_order_detail($1) as value", [id]);
  const issue = (id) => db.query("select coffee_private.phase8_issue_invoice($1) as id", [id]);
  const transition = (id, role, from, to) => scoped(role, "select public.phase7_transition($1,$2,$3,$4) as value", [id, from, to, "Kiểm thử"]);
  const stock = async () => (await db.query("select code,on_hand,reserved from public.ingredients order by code")).rows;
  const initialStock = await stock();

  await t.test("demo failure, session ownership, new attempt and exactly one simulated advance voucher", async () => {
    const { id, total } = await place();
    const failedKey = randomUUID();
    await assert.rejects(customer(id, "QR_FAILURE", failedKey, other), /ORDER_NOT_FOUND/);
    await assert.rejects(customer(id, "QR_FAILURE", failedKey, session, "anon"), { code: "42501" });
    await assert.rejects(customer(id, "QR_FAILURE", failedKey, session, "ADMIN"), { code: "42501" });
    const failed = await customer(id, "QR_FAILURE", failedKey);
    assert.deepEqual([failed.status, failed.amount, failed.simulated, failed.voucher], ["FAILED", total, true, null]);
    assert.deepEqual(await customer(id, "QR_FAILURE", failedKey), failed);
    assert.equal((await track(id)).paymentStatus, "FAILED");
    await assert.rejects(customer(id, "QR_SUCCESS", failedKey), /PAYMENT_KEY_CONFLICT/);

    // A receipt insert failure rolls back the payment and its audit.
    await db.exec(`create function public.test_reject_voucher() returns trigger language plpgsql as $$
      begin raise exception 'test voucher insert failure'; end $$;
      create trigger test_reject_voucher before insert on public.cash_vouchers
      for each row execute function public.test_reject_voucher()`);
    await assert.rejects(customer(id, "QR_SUCCESS"), /test voucher insert failure/);
    await db.exec("drop trigger test_reject_voucher on public.cash_vouchers; drop function public.test_reject_voucher()");
    assert.equal((await track(id)).paymentStatus, "FAILED");

    const key = randomUUID();
    const paid = await customer(id, "QR_SUCCESS", key);
    assert.deepEqual([paid.status, paid.amount, paid.method, paid.simulated], ["CONFIRMED", total, "DEMO_QR", true]);
    assert.equal(paid.voucher.startsWith("PT-"), true);
    assert.deepEqual(await customer(id, "QR_SUCCESS", key), paid);
    await assert.rejects(customer(id, "QR_SUCCESS"), /PAYMENT_CONFLICT/);
    assert.deepEqual((await track(id)).payment.entries, [paid]);
    const employee = await detail(id, "MANAGER");
    assert.deepEqual([employee.status, employee.paymentStatus, employee.invoice], ["PENDING", "PAID", null]);
    assert.deepEqual(employee.payment.entries, [paid]);
    const board = await scoped("ADMIN", "select public.phase7_orders(null,null,null,null,null,false,false,1) as value");
    assert.equal(board.orders.find((order) => order.id === id).simulatedPayment, true);
    await assert.rejects(issue(id), /INVOICE_NOT_ELIGIBLE/);
    assert.equal(await transition(id, "ADMIN", "PENDING", "ACCEPTED"), "ACCEPTED");
    await assert.rejects(transition(id, "ADMIN", "ACCEPTED", "CANCELLED"), /CANCELLATION_BLOCKED/);
    const { rows: [ledger] } = await db.query(`select
      (select count(*)::int from public.payments where order_id=$1) attempts,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id where p.order_id=$1) vouchers,
      (select category from public.cash_vouchers where code=$2) category,
      (select count(*)::int from public.invoices) invoices,
      (select count(*)::int from public.accounting_events) accounting,
      (select count(*)::int from public.stock_movements where type='OUT') issued`, [id, paid.voucher]);
    assert.deepEqual(ledger, { attempts: 2, vouchers: 1, category: "DEMO_COLLECTION", invoices: 0, accounting: 0, issued: 0 });
    const canceled = await refund(id, employee.refundableCharge.id, "ADMIN", total, total, true);
    assert.equal(canceled.simulated, true);
    assert.equal((await db.query("select category from public.cash_vouchers where code=$1", [canceled.voucher])).rows[0].category, "DEMO_REFUND");
    assert.deepEqual(await stock(), initialStock);
  });

  await t.test("a paid simulated QR order can be refunded and cancelled once after its original deadline", async () => {
    const before = await stock();
    const { id, total } = await place(session, { ...item, quantity: 1 });
    await customer(id, "REQUEST_CASH", null);
    await customer(id, "QR_SUCCESS");
    await db.query("update public.orders set reservation_expires_at=now()-interval '1 second' where id=$1", [id]);
    assert.equal(await scoped("service_role", "select public.phase6_release_expired(10) as value"), 0);
    const eligible = await detail(id, "ADMIN");
    assert.deepEqual([eligible.status, eligible.paymentStatus], ["PENDING", "PAID"]);
    const charge = eligible.refundableCharge.id;
    const key = randomUUID();
    const reason = "Kết thúc kiểm thử mô phỏng";
    const confirmed = await refund(id, charge, "ADMIN", total, total, true, key, reason);
    assert.deepEqual(await refund(id, charge, "ADMIN", total, total, true, key, reason), confirmed);
    const result = await detail(id, "ADMIN");
    assert.deepEqual([result.status, result.paymentStatus], ["CANCELLED", "REFUNDED"]);
    assert.equal(result.payment.entries.filter((entry) => entry.kind === "REFUND").length, 1);
    const { rows: [proof] } = await db.query(`select
      (select count(*)::int from public.payments where order_id=$1 and kind='REFUND') refunds,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id
        where p.order_id=$1 and p.original_payment_id=$2 and v.direction='OUT' and v.category='DEMO_REFUND') vouchers,
      (select count(*)::int from public.audit_logs where action='PAYMENT_REFUNDED' and metadata->>'orderId'=$1::text
        and metadata->>'reason'=$3) refund_audit,
      (select count(*)::int from public.audit_logs where entity='orders' and entity_id=$1
        and metadata->>'to'='CANCELLED' and metadata->>'reason'=$3) cancel_audit,
      (select count(*)::int from public.reservations where order_id=$1 and status='HELD') held`, [id, charge, reason]);
    assert.deepEqual(proof, { refunds: 1, vouchers: 1, refund_audit: 1, cancel_audit: 1, held: 0 });
    assert.deepEqual(await stock(), before);
  });

  await t.test("cash preference expires normally, with financial mutations limited to active roles", async () => {
    const { id } = await place();
    await assert.rejects(cash(id, "CASHIER"), /CASH_NOT_REQUESTED/);
    assert.deepEqual(await customer(id, "REQUEST_CASH", null), { cashRequested: true });
    assert.deepEqual(await customer(id, "REQUEST_CASH", null), { cashRequested: true });
    assert.equal((await track(id)).paymentStatus, "UNPAID");
    assert.equal((await track(id)).payment.cashRequested, true);
    for (const role of ["STAFF", "WAREHOUSE", "ACCOUNTANT", "INACTIVE", "anon", "service_role"]) {
      await assert.rejects(cash(id, role), { code: "42501" });
    }
    await assert.rejects(scoped("CASHIER", "select idempotency_key as value from public.payments"), { code: "42501" });
    await db.query("update public.orders set reservation_expires_at=now()-interval '1 second' where id=$1", [id]);
    await assert.rejects(cash(id, "CASHIER"), /ORDER_EXPIRED/);
    assert.equal(await scoped("service_role", "select public.phase6_release_expired(10) as value"), 1);
    await assert.rejects(cash(id, "CASHIER"), /PAYMENT_CLOSED/);
    assert.equal((await track(id)).timeline.at(-1).expired, true);
    assert.deepEqual(await stock(), initialStock);
  });

  await t.test("authorized cash receipt, capped partial refund, and final refund with atomic cancellation", async () => {
    const { id, total } = await place();
    await customer(id, "REQUEST_CASH");
    const key = randomUUID();
    const entered = await cash(id, "CASHIER", key);
    assert.deepEqual([entered.status, entered.simulated, entered.amount], ["CONFIRMED", false, total]);
    assert.deepEqual(await cash(id, "CASHIER", key), entered);
    await assert.rejects(cash(id, "CASHIER"), /PAYMENT_CONFLICT/);
    await assert.rejects(customer(id, "QR_SUCCESS"), /PAYMENT_CONFLICT/);
    const charge = (await detail(id, "CASHIER")).refundableCharge.id;
    assert.equal((await detail(id, "STAFF")).refundableCharge, null);
    assert.equal((await detail(id, "STAFF")).payment, null);
    const partialKey = randomUUID();
    const partialAmount = 10000;
    const remaining = Number(total) - partialAmount;
    await assert.rejects(refund(id, charge, "MANAGER", Number(total) + 1, total, true), /REFUND_LIMIT/);
    await assert.rejects(refund(id, charge, "CASHIER", total, total, false), /REFUND_NEEDS_CANCELLATION/);
    await assert.rejects(refund(id, charge, "STAFF", partialAmount, total, false), { code: "42501" });
    await assert.rejects(refund(id, charge, "CASHIER", partialAmount, total, false, randomUUID(), " "), /REFUND_REASON_REQUIRED/);
    const held = await stock();
    const partial = await refund(id, charge, "CASHIER", partialAmount, total, false, partialKey);
    assert.deepEqual(await refund(id, charge, "CASHIER", partialAmount, total, false, partialKey), partial);
    await assert.rejects(refund(id, charge, "CASHIER", partialAmount + 1, total, false, partialKey), /PAYMENT_KEY_CONFLICT/);
    await assert.rejects(refund(id, charge, "CASHIER", partialAmount, total, false), /REFUND_BALANCE_CHANGED/);
    assert.deepEqual(await stock(), held);
    assert.equal((await track(id)).paymentStatus, "PARTIALLY_REFUNDED");
    await assert.rejects(refund(id, charge, "CASHIER", remaining, remaining, true), { code: "42501" });
    await assert.rejects(refund(id, charge, "MANAGER", remaining - 1, remaining, true), /REFUND_BALANCE_CHANGED/);
    const cancelKey = randomUUID();
    await db.exec(`create function public.test_reject_cancellation() returns trigger language plpgsql as $$
      begin
        if new.entity='orders' and new.metadata->>'to'='CANCELLED' then raise exception 'test cancellation audit failure'; end if;
        return new;
      end $$;
      create trigger test_reject_cancellation before insert on public.audit_logs
      for each row execute function public.test_reject_cancellation()`);
    await assert.rejects(refund(id, charge, "MANAGER", remaining, remaining, true, cancelKey), /test cancellation audit failure/);
    assert.deepEqual(await stock(), held);
    assert.deepEqual((await track(id)).payment.entries.map((entry) => entry.voucher), [entered.voucher, partial.voucher]);
    assert.equal((await track(id)).status, "PENDING");
    await db.exec("drop trigger test_reject_cancellation on public.audit_logs; drop function public.test_reject_cancellation()");
    const final = await refund(id, charge, "MANAGER", remaining, remaining, true, cancelKey);
    assert.deepEqual(await refund(id, charge, "MANAGER", remaining, remaining, true, cancelKey), final);
    await assert.rejects(refund(id, charge, "MANAGER", 1, remaining, false), /REFUND_BLOCKED/);
    const result = await track(id);
    assert.deepEqual([result.status, result.paymentStatus, result.invoice], ["CANCELLED", "REFUNDED", null]);
    assert.deepEqual(result.payment.entries.map((entry) => entry.voucher), [entered.voucher, partial.voucher, final.voucher]);
    assert.equal((await detail(id, "ADMIN")).timeline.at(-1).reason, "Khách thay đổi nhu cầu");
    assert.equal(await scoped("service_role", "select public.phase6_release_expired(10) as value"), 0);
    assert.deepEqual(await stock(), initialStock);
    assert.deepEqual((await db.query(`select v.direction, v.category, p.original_payment_id
      from public.cash_vouchers v join public.payments p on v.payment_id=p.id where p.order_id=$1
      order by p.confirmed_at,p.id`, [id])).rows, [
      { direction: "IN", category: "CUSTOMER_ADVANCE", original_payment_id: null },
      { direction: "OUT", category: "CUSTOMER_REFUND", original_payment_id: charge },
      { direction: "OUT", category: "CUSTOMER_REFUND", original_payment_id: charge },
    ]);
  });

  await t.test("one immutable invoice reads the fulfilled order snapshot for its own session and authorized employee", async () => {
    for (const script of ["seed_phase61_customization.sql", "stock_phase61_customization.sql"]) {
      await db.exec(await readFile(new URL("../../supabase/" + script, import.meta.url), "utf8"));
    }
    const { rows: [customization] } = await db.query(`select v.id variant, t.id topping
      from public.product_variants v join public.product_toppings pt on pt.product_id=v.product_id
      join public.toppings t on t.id=pt.topping_id
      where v.product_id=$1 and v.name='L' and t.name='Thạch cà phê'`, [product.id]);
    const { id, total, lines } = await place(session, { ...item, variantId: customization.variant,
      toppings: [{ id: customization.topping, quantity: 1 }], sugar: "PCT_30", ice: "LESS" });
    await customer(id, "QR_SUCCESS");
    await assert.rejects(issue(id), /INVOICE_NOT_ELIGIBLE/);
    for (const role of ["ADMIN", "CASHIER", "anon", "service_role"]) {
      await assert.rejects(scoped(role, "select coffee_private.phase8_issue_invoice($1) as value", [id]), { code: "42501" });
    }
    await assert.rejects(db.transaction(async (tx) => {
      await tx.query("update public.orders set status='COMPLETED',completed_at=now() where id=$1", [id]);
      await tx.query("select coffee_private.phase8_issue_invoice($1)", [id]);
    }), /INVOICE_NOT_ELIGIBLE/);
    // Construct a valid fulfilled fixture in the isolated database. Phase 8 never performs these updates.
    await db.transaction(async (tx) => {
      await tx.query("update public.orders set status='PREPARING' where id=$1", [id]);
      await tx.query(`insert into public.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,order_id,event_key)
        select i.id,'OUT',-r.qty,i.avg_cost,r.order_id,'fixture-out:'||r.id
        from public.reservations r join public.ingredients i on i.id=r.ingredient_id where r.order_id=$1`, [id]);
      await tx.query(`update public.ingredients i set on_hand=i.on_hand-r.qty,reserved=i.reserved-r.qty
        from public.reservations r where r.order_id=$1 and r.ingredient_id=i.id`, [id]);
      await tx.query("update public.reservations set status='CONSUMED' where order_id=$1", [id]);
      await tx.query("update public.orders set status='COMPLETED',completed_at=now() where id=$1", [id]);
    });
    const invoiceId = (await issue(id)).rows[0].id;
    assert.equal((await issue(id)).rows[0].id, invoiceId);
    await db.query("update public.products set base_price=base_price+1000,name='Tên sau khi cập nhật' where id=$1", [product.id]);
    await db.query("update public.toppings set price=price+1000,name='Topping sau khi cập nhật' where id=$1", [customization.topping]);
    const tracked = await track(id);
    assert.deepEqual(tracked.lines, lines);
    assert.deepEqual([tracked.invoice.code, tracked.invoice.subtotal, tracked.invoice.total], ["HD-" + tracked.code, total, total]);
    assert.deepEqual((await detail(id, "CASHIER")).invoice, tracked.invoice);
    assert.equal(await detail(id, "STAFF"), null);
    await assert.rejects(detail(id, "WAREHOUSE"), { code: "42501" });
    assert.equal(await track(id, other), null);
    await assert.rejects(db.query("update public.invoices set code='UPDATED' where id=$1", [invoiceId]), /immutable/);
    await assert.rejects(db.query("update public.order_items set name_snapshot='UPDATED' where order_id=$1", [id]), /frozen/);
    assert.equal((await db.query("select count(*)::int n from public.accounting_events")).rows[0].n, 0);
  });
});
