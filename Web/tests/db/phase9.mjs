import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

test("Phase 9 inventory, reconciliation and stock issue", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());
  for (const file of ["seed.sql", "seed_phase61_customization.sql", "stock_phase61_customization.sql"]) {
    await db.exec(await readFile(new URL("../../supabase/" + file, import.meta.url), "utf8"));
  }
  const employees = {};
  for (const role of ["ADMIN", "MANAGER", "WAREHOUSE", "CASHIER", "STAFF", "ACCOUNTANT", "INACTIVE"]) {
    const id = randomUUID();
    employees[role] = id;
    await db.query("insert into auth.users(id,email_confirmed_at) values($1,now())", [id]);
    await db.query("insert into public.profiles(id,full_name,role,active) values($1,$2,$3,$4)",
      [id, role, role === "INACTIVE" ? "ADMIN" : role, role !== "INACTIVE"]);
  }

  function scoped(role, sql, values = [], anonymous = false) {
    return db.transaction(async (tx) => {
      await tx.exec(employees[role] ? "set local role authenticated"
        : role === "customer" ? "set local role service_role" : "set local role anon");
      await tx.query("select set_config('request.jwt.claims',$1,true)",
        [JSON.stringify({ sub: employees[role], is_anonymous: anonymous, user_metadata: { role: "ADMIN" } })]);
      return (await tx.query(sql, values)).rows[0]?.value;
    });
  }
  const write = (role, action, row, anonymous = false) =>
    scoped(role, "select public.phase9_inventory_write($1,$2) as value", [action, row], anonymous);
  const read = (role, section, id = null, ingredient = null) =>
    scoped(role, "select public.phase9_inventory_read($1,$2,1,$3) as value", [section, id, ingredient]);
  const stock = (code) => db.query("select id, code, on_hand, reserved, avg_cost from public.ingredients where code=$1", [code])
    .then((result) => result.rows[0]);
  const coffee = await stock("CF");
  const milk = await stock("MILK");

  const hash = "9".repeat(64);
  const { rows: [{ id: session }] } = await db.query(`insert into public.table_sessions(table_id,token_hash,expires_at)
    select id,$1,now()+interval '1 hour' from public.dining_tables where code='B01' returning id`, [hash]);
  const { rows: [{ product, variant, topping }] } = await db.query(`select p.id product, v.id variant, top.topping
    from public.products p join public.product_variants v on v.product_id=p.id
    cross join lateral (select t.id topping from public.toppings t where t.name like 'Thạch cà phê%') top
    where p.name = 'Cà phê sữa' and v.name = 'L'`);
  async function place() {
    const item = { productId: product, variantId: variant, quantity: 2,
      toppings: [{ id: topping, quantity: 1 }], sugar: "PCT_30", ice: "MORE", note: "" };
    const key = randomUUID();
    const checkout = (quote) => scoped("customer", "select public.phase6_checkout($1,$2,$3,$4,$5) as value",
      [hash, session, key, [item], quote]);
    return (await checkout((await checkout(null)).quote.id)).order;
  }
  const move = (id, role, from, to) => scoped(role,
    "select public.phase7_transition($1,$2,$3,'Thử nghiệm') as value", [id, from, to]);
  const pay = (id) => scoped("customer",
    "select public.phase8_customer_payment($1,$2,$3,'QR_SUCCESS') as value", [hash, id, randomUUID()]);
  async function failAudit(action) {
    await db.exec(`create function public.phase9_test_audit_failure() returns trigger language plpgsql as $$
      begin
        if new.action = tg_argv[0] then raise exception 'test audit failure'; end if;
        return new;
      end $$;
      create trigger phase9_test_audit_failure before insert on public.audit_logs
        for each row execute function public.phase9_test_audit_failure('${action}')`);
  }
  const restoreAudit = () => db.exec(`drop trigger phase9_test_audit_failure on public.audit_logs;
    drop function public.phase9_test_audit_failure()`);

  let supplier;
  await t.test("role gates, supplier and ingredient management, and legacy purchase stays unpaid", async () => {
    for (const role of ["CASHIER", "STAFF", "ACCOUNTANT", "INACTIVE", "anon", "customer"]) {
      await assert.rejects(read(role, "purchases"), { code: "42501" });
    }
    for (const role of ["MANAGER", "CASHIER", "STAFF", "ACCOUNTANT", "INACTIVE", "anon", "customer"]) {
      await assert.rejects(write(role, "supplier", { name: "Denied" }), { code: "42501" });
    }
    await assert.rejects(write("ADMIN", "supplier", { name: "Denied" }, true), { code: "42501" });
    await assert.rejects(scoped("WAREHOUSE", "update public.ingredients set on_hand=100"), { code: "42501" });
    assert.ok((await read("ACCOUNTANT", "inventory-report")).rows.length);
    assert.ok((await read("MANAGER", "stock-movements")).rows.length);
    assert.ok((await read("ADMIN", "ingredients")).rows.length);
    supplier = await write("WAREHOUSE", "supplier", { code: "test-ncc", name: "Kho mẫu", active: true });
    const id = await write("ADMIN", "ingredient", {
      code: "TEST-ING", name: "Mẫu ml", active: true, unit: "ml", reorderLevel: "10",
    });
    const { rows } = await read("WAREHOUSE", "ingredients");
    assert.deepEqual(rows.find((row) => row.id === id), {
      id, code: "TEST-ING", name: "Mẫu ml", unit: "ml", active: true, onHand: "0.000000", reserved: "0.000000",
      available: "0.000000", avgCost: "0.00000000", reorderLevel: "10.000000", low: true,
    });
    await assert.rejects(write("WAREHOUSE", "ingredient", {
      id: coffee.id, name: "Cà phê", active: false, reorderLevel: "10",
    }), /INGREDIENT_IN_USE/);
    const { rows: [legacy] } = await db.query(`select r.code, r.status, count(v.id)::int as vouchers
      from public.purchase_receipts r left join public.cash_vouchers v on v.receipt_id=r.id
      where r.code='DEMO61-RESTOCK' group by r.id`);
    assert.deepEqual(legacy, { code: "DEMO61-RESTOCK", status: "POSTED", vouchers: 0 });
    await assert.rejects(db.query("update public.purchase_receipts set total=0 where code='DEMO61-RESTOCK'"), /POSTED_DOCUMENT_IMMUTABLE/);
  });

  await t.test("draft revisions, base units, rounding, moving average and exactly one post", async () => {
    const ingredient = await stock("TEST-ING");
    const id = randomUUID();
    const draft = { id, revision: 0, supplierId: supplier, items: [
      { ingredientId: coffee.id, quantity: "0.5", unit: "kg", unitPrice: "300001" },
      { ingredientId: ingredient.id, quantity: "1.5", unit: "l", unitPrice: "12001" },
    ] };
    assert.equal(await write("WAREHOUSE", "savePurchase", draft), id);
    assert.equal(await write("WAREHOUSE", "savePurchase", draft), id);
    assert.equal((await stock("CF")).on_hand, coffee.on_hand);
    assert.equal((await stock("TEST-ING")).on_hand, "0.000000");
    const updated = { ...draft, revision: 1, items: [...draft.items, { ingredientId: milk.id, quantity: "1", unit: "ml", unitPrice: "25" }] };
    await write("WAREHOUSE", "savePurchase", updated);
    assert.equal(await write("WAREHOUSE", "savePurchase", updated), id);
    await assert.rejects(write("WAREHOUSE", "postPurchase", { id, revision: 1 }), /INVENTORY_CHANGED/);
    await assert.rejects(write("MANAGER", "postPurchase", { id, revision: 2 }), { code: "42501" });
    const post = () => write("WAREHOUSE", "postPurchase", { id, revision: 2 });
    await failAudit("PURCHASE_POSTED");
    await assert.rejects(post(), /test audit failure/);
    await restoreAudit();
    assert.deepEqual(await stock("CF"), coffee);
    assert.equal((await read("WAREHOUSE", "purchases", id)).rows[0].status, "DRAFT");
    assert.equal((await db.query("select count(*)::int as n from public.stock_movements where receipt_id=$1", [id])).rows[0].n, 0);
    await post();
    assert.equal(await post(), id);
    assert.equal((await stock("CF")).on_hand, "1500.000000");
    assert.equal((await stock("CF")).avg_cost, "233.33400000");
    assert.equal((await stock("TEST-ING")).on_hand, "1500.000000");
    assert.equal((await stock("TEST-ING")).avg_cost, "12.00133333");
    await write("ADMIN", "supplier", { id: supplier, name: "Tên mới", active: true });
    await write("WAREHOUSE", "ingredient", { id: ingredient.id, name: "Đã đổi tên", active: true, reorderLevel: "10" });
    const { rows: [receipt] } = await read("MANAGER", "purchases", id);
    assert.deepEqual([receipt.status, receipt.total, receipt.supplier, receipt.createdBy, receipt.postedBy],
      ["POSTED", "168028", "Kho mẫu", "WAREHOUSE", "WAREHOUSE"]);
    assert.equal(receipt.items.find((line) => line.ingredientId === ingredient.id).name, "Mẫu ml");
    const { rows: [check] } = await db.query(`select
      (select count(*)::int from public.stock_movements where receipt_id=$1 and type='IN') movements,
      (select sum(value)::text from public.stock_movements where receipt_id=$1) total,
      (select count(*)::int from public.audit_logs where entity_id=$1 and action='PURCHASE_POSTED') audit,
      (select count(*)::int from public.cash_vouchers) vouchers,
      (select count(*)::int from public.expenses) expenses,
      (select count(*)::int from public.accounting_events) accounting`, [id]);
    assert.deepEqual(check, { movements: 3, total: "168028", audit: 1, vouchers: 0, expenses: 0, accounting: 0 });
    await assert.rejects(db.query("update public.purchase_items set qty=qty+1 where receipt_id=$1", [id]), /POSTED_DOCUMENT_IMMUTABLE/);
    await assert.rejects(db.query("insert into public.purchase_items(receipt_id,ingredient_id,qty,unit_cost) select $1,id,1,0 from public.ingredients where code='ICE'",
      [id]), /POSTED_DOCUMENT_IMMUTABLE/);

    const wrongUnit = { ...draft, id: randomUUID(), items: [{ ...draft.items[0], unit: "l" }] };
    await assert.rejects(write("WAREHOUSE", "savePurchase", wrongUnit), /INVALID_INVENTORY_INPUT/);
    assert.equal((await read("WAREHOUSE", "purchases", wrongUnit.id)).rows.length, 0);
    const cancelled = { ...draft, id: randomUUID() };
    await write("ADMIN", "savePurchase", cancelled);
    await write("ADMIN", "cancelPurchase", { id: cancelled.id, revision: 1 });
    await assert.rejects(write("ADMIN", "postPurchase", { id: cancelled.id, revision: 1 }), /INVENTORY_CHANGED/);
  });

  const order = await place();
  await t.test("recipe revision keeps old customization snapshots and checks edits against current version", async () => {
    const { rows: recipes } = await read("WAREHOUSE", "recipes");
    const current = recipes.find((recipe) => recipe.id === product && recipe.variantId === variant);
    assert.ok(current);
    const ice = await stock("ICE");
    const changed = { ...current, items: current.items.map((line) =>
      line.ingredientId === ice.id ? { ...line, quantity: "200" } : line) };
    const next = await write("MANAGER", "recipe", changed);
    assert.notEqual(next, current.expected);
    await assert.rejects(write("WAREHOUSE", "recipe", changed), /INVENTORY_CHANGED/);
    await assert.rejects(write("MANAGER", "recipe", { ...changed, expected: next, items: changed.items.filter((line) => line.ingredientId !== ice.id) }),
      /RECIPE_CHOICE_INGREDIENT_REQUIRED/);
    const toppingRecipe = recipes.find((recipe) => recipe.id === topping);
    assert.ok(toppingRecipe);
    const scaledTopping = { ...toppingRecipe, items: toppingRecipe.items.map((line) => ({ ...line, quantity: "20" })) };
    await write("WAREHOUSE", "recipe", scaledTopping);
    await assert.rejects(write("WAREHOUSE", "recipe", toppingRecipe), /INVENTORY_CHANGED/);
    const { rows } = await db.query(`select (select quantity::text from coffee_private.recipe_customizations
      where recipe_id=$1 and kind='ice' and choice='MORE') new_ice,
      (select quantity::text from coffee_private.recipe_customizations where recipe_id=$2 and kind='ice' and choice='MORE') old_ice,
      (select r.qty::text from public.reservations r where r.order_id=$3 and r.ingredient_id=$4) held`,
      [next, current.expected, order.id, ice.id]);
    assert.deepEqual(rows[0], { new_ice: "240.000000", old_ice: "252.000000", held: "504.000000" });
  });

  await t.test("physical counts below holds fail; correction keeps the first ledger entry and reason", async () => {
    const before = await stock("CF");
    const count = { id: coffee.id, key: randomUUID(), expected: before.on_hand, counted: "1", reason: "Kiểm đếm" };
    await assert.rejects(write("WAREHOUSE", "adjust", count), /STOCK_BELOW_RESERVED/);
    assert.deepEqual(await stock("CF"), before);
    count.counted = "1450";
    const entry = await write("WAREHOUSE", "adjust", count);
    assert.equal(await write("WAREHOUSE", "adjust", count), entry);
    await assert.rejects(write("WAREHOUSE", "adjust", { ...count, reason: "Lý do khác" }), /INVENTORY_CHANGED/);
    await assert.rejects(write("WAREHOUSE", "adjust", { ...count, key: randomUUID() }), /INVENTORY_CHANGED/);
    const corrected = await write("ADMIN", "adjust", { ...count, key: randomUUID(), expected: "1450", counted: "1475",
      reason: "Kiểm lại bao cà phê", correctionId: entry });
    const movement = (await read("WAREHOUSE", "stock-movements", null, coffee.id)).rows;
    assert.deepEqual(movement.slice(0, 2).map((row) => [row.id, row.quantity, row.correctionId, row.actor]), [
      [corrected, "25.000000", entry, "ADMIN"], [entry, "-50.000000", null, "WAREHOUSE"],
    ]);
    const row = (await read("ACCOUNTANT", "inventory-report")).rows.find((item) => item.id === coffee.id);
    assert.deepEqual([row.matched, row.ledger, row.adjusted, row.held], [true, "1475.000000", "-25.000000", before.reserved]);
  });

  await t.test("paid preparation consumes frozen snapshots, guards READY/SERVED and preserves unposted accounting", async () => {
    await move(order.id, "STAFF", "PENDING", "ACCEPTED");
    await assert.rejects(move(order.id, "STAFF", "ACCEPTED", "PREPARING"), /PAYMENT_REQUIRED/);
    await pay(order.id);
    for (const role of ["CASHIER", "WAREHOUSE", "ACCOUNTANT", "INACTIVE"]) {
      await assert.rejects(move(order.id, role, "ACCEPTED", "PREPARING"), { code: "42501" });
    }
    await db.query("update public.reservations set qty=qty-1 where order_id=$1 and ingredient_id=$2", [order.id, coffee.id]);
    await assert.rejects(move(order.id, "STAFF", "ACCEPTED", "PREPARING"), /STOCK_RESERVATION_MISMATCH/);
    await db.query("update public.reservations set qty=qty+1 where order_id=$1 and ingredient_id=$2", [order.id, coffee.id]);
    const before = (await db.query(`select r.ingredient_id, r.qty, i.on_hand, i.reserved, i.avg_cost
      from public.reservations r join public.ingredients i on i.id=r.ingredient_id where order_id=$1`, [order.id])).rows;
    await failAudit("ORDER_TRANSITION");
    await assert.rejects(move(order.id, "STAFF", "ACCEPTED", "PREPARING"), /test audit failure/);
    await restoreAudit();
    const { rows: [rollback] } = await db.query(`select status,
      (select count(*)::int from public.reservations where order_id=$1 and status='HELD') held,
      (select count(*)::int from public.stock_movements where order_id=$1) issues from public.orders where id=$1`, [order.id]);
    assert.deepEqual(rollback, { status: "ACCEPTED", held: before.length, issues: 0 });
    assert.equal(await move(order.id, "STAFF", "ACCEPTED", "PREPARING"), "PREPARING");
    assert.equal(await move(order.id, "ADMIN", "ACCEPTED", "PREPARING"), "PREPARING");
    const { rows: after } = await db.query(`select r.ingredient_id, r.status, -m.qty_signed qty, m.unit_cost_snapshot cost,
      i.on_hand, i.reserved, m.actor_id from public.reservations r join public.ingredients i on i.id=r.ingredient_id
      join public.stock_movements m on m.order_id=r.order_id and m.ingredient_id=r.ingredient_id where r.order_id=$1`, [order.id]);
    assert.equal(after.length, before.length);
    for (const row of after) {
      const opening = before.find((old) => old.ingredient_id === row.ingredient_id);
      assert.deepEqual([row.status, row.qty, row.cost, row.actor_id], ["CONSUMED", opening.qty, opening.avg_cost, employees.STAFF]);
      assert.equal(Number(row.on_hand), Number(opening.on_hand) - Number(opening.qty));
      assert.equal(Number(row.reserved), Number(opening.reserved) - Number(opening.qty));
    }
    await assert.rejects(move(order.id, "ADMIN", "PREPARING", "CANCELLED"), /PHASE_DISABLED/);
    await move(order.id, "MANAGER", "PREPARING", "READY");
    await move(order.id, "STAFF", "READY", "SERVED");
    const { rows: [totals] } = await db.query(`select
      (select count(*)::int from public.audit_logs where entity_id=$1 and metadata->>'to'='PREPARING') audits,
      (select count(*)::int from public.invoices where order_id=$1) invoices,
      (select count(*)::int from public.accounting_events where order_id=$1) accounting,
      coffee_private.phase9_frozen_issue_cost($1)::text AS frozen,
      (select sum(value)::text from public.stock_movements where order_id=$1 and type='OUT') AS issued`, [order.id]);
    assert.equal(totals.frozen, totals.issued);
    assert.ok(Number(totals.frozen) > 0);
    assert.deepEqual([totals.audits, totals.invoices, totals.accounting], [1, 0, 0]);

    const inventoryCost = (await stock("CF")).avg_cost;
    const laterReceipt = randomUUID();
    await write("WAREHOUSE", "savePurchase", { id: laterReceipt, revision: 0, supplierId: supplier,
      items: [{ ingredientId: coffee.id, quantity: "100", unit: "g", unitPrice: "500" }] });
    await write("WAREHOUSE", "postPurchase", { id: laterReceipt, revision: 1 });
    assert.notEqual((await stock("CF")).avg_cost, inventoryCost);
    assert.equal((await db.query("select coffee_private.phase9_frozen_issue_cost($1)::text as value", [order.id])).rows[0].value,
      totals.frozen);
  });
});
