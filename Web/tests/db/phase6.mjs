import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

let db;
let coffee;
let inactive;
let variant;
let topping;
let tableSession;
let otherSession;
let expiredSession;
let placed;
const hash = (value) => createHash("sha256").update(value).digest("hex");

before(async () => {
  db = await migratedTestDatabase();
  await db.exec(await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8"));
  coffee = (await db.query("select id from public.products where name = 'Cà phê sữa'")).rows[0].id;
  inactive = (await db.query("select id from public.products where name = 'Bạc xỉu'")).rows[0].id;
  variant = (await db.query("insert into public.product_variants(product_id,name,price_delta) values ($1,'Lớn',5000) returning id", [coffee])).rows[0].id;
  const recipe = (await db.query("insert into public.recipes(product_id,variant_id,version) values ($1,$2,2) returning id", [coffee, variant])).rows[0].id;
  await db.query(`
    insert into public.recipe_items(recipe_id,ingredient_id,quantity)
    select $1, item.ingredient_id, item.quantity from public.recipe_items item
    join public.recipes r on r.id = item.recipe_id where r.product_id = $2 and r.variant_id is null
  `, [recipe, coffee]);
  await db.query(`
    insert into coffee_private.recipe_customizations(recipe_id,ingredient_id,kind,choice,quantity)
    select $1::uuid,id,'sugar','LESS',20 from public.ingredients where code = 'MILK'
    union all select $1::uuid,id,'ice','NONE',0 from public.ingredients where code = 'ICE'
  `, [recipe]);
  topping = (await db.query("insert into public.toppings(name,price) values ('Thạch',7000) returning id")).rows[0].id;
  await db.query("insert into public.product_toppings values ($1,$2)", [coffee, topping]);
  await db.query("insert into public.topping_recipe_items select $1,id,2 from public.ingredients where code = 'CF'", [topping]);
  tableSession = await open("B01");
  otherSession = await open("B02");
  expiredSession = await open("B03", "-1 minute");
});

after(async () => db?.close());

async function open(code, lifetime = "2 hours") {
  const digest = hash(randomUUID());
  const result = await db.query(`
    insert into public.table_sessions(table_id, token_hash, expires_at)
    select id,$1,now() + $2::interval from public.dining_tables where code = $3 returning id
  `, [digest, lifetime, code]);
  return { id: result.rows[0].id, hash: digest };
}

function as(role, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql, params)).rows[0]?.value;
  });
}

const checkout = (table, key, items, quote = null) =>
  as("service_role", "select public.phase6_checkout($1,$2,$3,$4,$5) as value", [table.hash, table.id, key, items, quote]);
const track = (table, id) =>
  as("service_role", "select public.phase6_track_order($1,$2) as value", [table.hash, id]);
const item = (overrides = {}) => ({
  productId: coffee, variantId: null, quantity: 1, toppings: [], sugar: "DEFAULT", ice: "DEFAULT", note: "", ...overrides,
});
const stock = async () => (await db.query("select code,on_hand,reserved from public.ingredients order by code")).rows;
const placements = async () => (await db.query(`
  select (select count(*)::int from public.orders) as orders,
         (select count(*)::int from public.order_items) as items,
         (select count(*)::int from public.order_item_toppings) as toppings,
         (select count(*)::int from public.order_recipe_snapshots) as snapshots,
         (select count(*)::int from public.reservations) as reservations
`)).rows[0];

test("ordering RPCs are server-only and public choices expose no quantities or recipe IDs", async () => {
  for (const role of ["anon", "authenticated"]) {
    await assert.rejects(as(role, "select public.phase6_checkout(null,null,null,null,null)"), { code: "42501" });
    await assert.rejects(as(role, "select public.phase6_track_order(null,null)"), { code: "42501" });
    await assert.rejects(as(role, "select public.phase6_session(null)"), { code: "42501" });
    await assert.rejects(as(role, "select public.phase6_release_expired(50)"), { code: "42501" });
    await assert.rejects(as(role, "select * from coffee_private.recipe_customizations"), { code: "42501" });
  }
  const choices = await as("anon", "select public.phase6_menu_choices() as value");
  assert.deepEqual(choices.find(({ variantId }) => variantId === variant), {
    productId: coffee, variantId: variant, sugar: ["LESS"], ice: ["NONE"],
  });
  assert.doesNotMatch(JSON.stringify(choices), /ingredient|recipe|quantity/);
  assert.equal((await as("service_role", "select public.phase6_session($1) as value", [tableSession.hash])).code, "B01");
});

test("invalid sessions, quantities, products and unsupported options make no writes", async () => {
  const before = await placements();
  for (const table of [expiredSession, { ...tableSession, hash: hash("unknown") }, { ...tableSession, id: otherSession.id }]) {
    await assert.rejects(checkout(table, randomUUID(), [item()]), /INVALID_SESSION/);
  }
  for (const quantity of [0, -1, 1.5, 21, "2"]) {
    await assert.rejects(checkout(tableSession, randomUUID(), [item({ quantity })]), /INVALID_CART/);
  }
  await assert.rejects(checkout(tableSession, randomUUID(), []), /INVALID_CART/);
  await assert.rejects(checkout(tableSession, randomUUID(), [item({ productId: inactive })]), /PRODUCT_UNAVAILABLE/);
  await assert.rejects(checkout(tableSession, randomUUID(), [item({ variantId: randomUUID() })]), /INVALID_OPTION/);
  await assert.rejects(checkout(tableSession, randomUUID(), [item({ toppings: [{ id: randomUUID(), quantity: 1 }] })]), /INVALID_OPTION/);
  await assert.rejects(checkout(tableSession, randomUUID(), [item({ ice: "NONE" })]), /INVALID_OPTION/);
  await db.query("update public.products set active = true where id = $1", [inactive]);
  try {
    await assert.rejects(checkout(tableSession, randomUUID(), [item({ productId: inactive })]), /RECIPE_UNAVAILABLE/);
  } finally {
    await db.query("update public.products set active = false where id = $1", [inactive]);
  }
  assert.deepEqual(await placements(), before);
});

test("checkout writes immutable-price snapshots and aggregates holds once per ingredient", async () => {
  const previousStock = await stock();
  const custom = item({ variantId: variant, quantity: 2, note: "  Mang ra bàn  ", sugar: "LESS", ice: "NONE",
    toppings: [{ id: topping, quantity: 3 }] });
  const idempotency = randomUUID();
  const result = await checkout(tableSession, idempotency, [item({ price: "1" }), custom]);
  assert.equal(result.kind, "quote");
  assert.equal(result.quote.total, "157000");
  assert.equal((await placements()).orders, 0);
  const submitted = await checkout(tableSession, idempotency, [custom, item()], result.quote.id);
  assert.equal(submitted.kind, "order");
  placed = submitted.order;
  assert.match(placed.code, /^H-[0-9A-F]{10}$/);
  assert.equal(placed.table, "B01");
  assert.equal(placed.total, "157000");
  assert.equal(placed.status, "PENDING");
  assert.equal(placed.paymentStatus, "UNPAID");
  assert.equal(placed.lines.find((line) => line.variant === "Lớn").note, "Mang ra bàn");
  assert.doesNotMatch(JSON.stringify(placed), /token_hash|request_hash|cost|ingredient|session_id/);

  const saved = await db.query(`
    select unit_price,base_price_snapshot,size_delta_snapshot,line_total,qty,sugar,ice
    from public.order_items where order_id = $1 and variant_snapshot = 'Lớn'
  `, [placed.id]);
  assert.deepEqual(saved.rows.map((line) => Object.values(line).map(String)), [
    ["40000", "35000", "5000", "122000", "2", "LESS", "NONE"],
  ]);
  const toppingRow = (await db.query("select name_snapshot,price_snapshot,qty from public.order_item_toppings")).rows[0];
  assert.deepEqual(Object.values(toppingRow).map(String), ["Thạch", "7000", "3"]);
  const recipeRows = (await db.query(`
    select i.code,s.quantity,s.recipe_version from public.order_recipe_snapshots s
    join public.ingredients i on i.id = s.ingredient_id join public.order_items l on l.id = s.order_item_id
    where l.order_id = $1 and l.variant_snapshot = 'Lớn' order by i.code
  `, [placed.id])).rows;
  assert.deepEqual(recipeRows.map(({ code, quantity, recipe_version }) => [code, Number(quantity), recipe_version]),
    [["CF", 62, 2], ["CUP", 2, 2], ["MILK", 40, 2], ["STRAW", 2, 2]]);
  const holds = (await db.query(`
    select i.code,r.qty,r.status from public.reservations r join public.ingredients i on i.id = r.ingredient_id
    where r.order_id = $1 order by i.code
  `, [placed.id])).rows;
  assert.deepEqual(holds.map(({ code, qty, status }) => [code, Number(qty), status]),
    [["CF", 87, "HELD"], ["CUP", 3, "HELD"], ["ICE", 150, "HELD"], ["MILK", 70, "HELD"], ["STRAW", 3, "HELD"]]);
  const heldStock = await stock();
  assert.deepEqual(heldStock.map(({ on_hand }) => on_hand), previousStock.map(({ on_hand }) => on_hand));

  const again = await checkout(tableSession, idempotency, [{ ...custom, quantity: 1 }, item(), { ...custom, quantity: 1, note: "Mang ra bàn" }], result.quote.id);
  assert.equal(again.order.id, placed.id);
  assert.equal((await placements()).orders, 1);
  assert.deepEqual(await stock(), heldStock);
  await assert.rejects(checkout(tableSession, idempotency, [item()], result.quote.id), /IDEMPOTENCY_CONFLICT/);
  assert.equal((await track(tableSession, placed.id)).id, placed.id);
  assert.equal(await track(otherSession, placed.id), null);
  assert.equal(await track(expiredSession, placed.id), null);

  const { rows: [ledger] } = await db.query(`
    select (select count(*)::int from public.payments) as payments,
           (select count(*)::int from public.invoices) as invoices,
           (select count(*)::int from public.stock_movements where type = 'OUT') as issues,
           (select count(*)::int from public.accounting_events) as accounting,
           (select count(*)::int from public.cash_vouchers) as vouchers
  `);
  assert.deepEqual(ledger, { payments: 0, invoices: 0, issues: 0, accounting: 0, vouchers: 0 });
});

test("a price change invalidates confirmation and preserves historical order prices", async () => {
  const key = randomUUID();
  const before = await checkout(tableSession, key, [item()]);
  assert.equal(before.quote.total, "35000");
  await db.query("update public.products set base_price = 37000 where id = $1", [coffee]);
  const result = await checkout(tableSession, key, [item()], before.quote.id);
  assert.equal(result.kind, "quote");
  assert.equal(result.quote.total, "37000");
  assert.notEqual(result.quote.id, before.quote.id);
  assert.equal((await placements()).orders, 1);
  assert.equal((await track(tableSession, placed.id)).total, "157000");
});

test("stock is checked again at confirmation and failures roll back all writes", async () => {
  const key = randomUUID();
  const reviewed = await checkout(otherSession, key, [item()]);
  const before = await placements();
  const currentStock = await stock();
  await db.exec("update public.ingredients set on_hand = reserved + 1 where code = 'CF'");
  try {
    await assert.rejects(checkout(otherSession, key, [item()], reviewed.quote.id), /OUT_OF_STOCK/);
    assert.equal((await db.query("select count(*)::int as count from public.ingredients where on_hand < reserved")).rows[0].count, 0);
  } finally {
    await db.query("update public.ingredients set on_hand = $1 where code = 'CF'", [currentStock.find(({ code }) => code === "CF").on_hand]);
  }
  await db.exec(`
    create function public.phase6_test_failure() returns trigger language plpgsql as $$
      begin raise exception 'forced failure after order and snapshots'; end
    $$;
    create trigger phase6_test_failure before insert on public.reservations
      for each row execute function public.phase6_test_failure();
  `);
  try {
    await assert.rejects(checkout(otherSession, key, [item()], reviewed.quote.id), /forced failure/);
  } finally {
    await db.exec("drop trigger phase6_test_failure on public.reservations; drop function public.phase6_test_failure()");
  }
  assert.deepEqual(await placements(), before);
  assert.deepEqual(await stock(), currentStock);
});

test("expiry cancels abandoned PENDING and ACCEPTED orders and preserves funded holds", async () => {
  async function makeOrder() {
    const key = randomUUID();
    const review = await checkout(otherSession, key, [item()]);
    return (await checkout(otherSession, key, [item()], review.quote.id)).order.id;
  }
  const accepted = await makeOrder();
  const paid = await makeOrder();
  const paying = await makeOrder();
  const before = await stock();
  await db.query("update public.orders set status = 'ACCEPTED' where id = $1", [accepted]);
  await db.query(`
    insert into public.payments(order_id,kind,method,status,amount,reference,confirmed_at)
    values ($1,'CHARGE','CASH','CONFIRMED',37000,'paid-fixture',now()),
           ($2,'CHARGE','DEMO_QR','PENDING',37000,'pending-fixture',null)
  `, [paid, paying]);
  await db.exec("update public.orders set reservation_expires_at = now() - interval '1 minute'");
  assert.equal(await as("service_role", "select public.phase6_release_expired(50) as value"), 2);
  assert.equal(await as("service_role", "select public.phase6_release_expired(50) as value"), 0);
  assert.equal((await track(tableSession, placed.id)).status, "CANCELLED");
  assert.equal((await track(otherSession, accepted)).status, "CANCELLED");
  assert.equal((await track(otherSession, paid)).paymentStatus, "PAID");
  assert.equal((await track(otherSession, paying)).paymentStatus, "PENDING");
  const { rows } = await db.query("select status from public.reservations where order_id = $1", [placed.id]);
  assert.ok(rows.length && rows.every(({ status }) => status === "RELEASED"));
  assert.equal(Number(before.find(({ code }) => code === "CF").reserved) - Number((await stock()).find(({ code }) => code === "CF").reserved), 112);
  assert.equal((await db.query("select count(*)::int as count from public.audit_logs where entity_id = $1 and action = 'QR_RESERVATION_EXPIRED'", [placed.id])).rows[0].count, 1);
  await assert.rejects(db.query(`
    insert into public.payments(order_id,kind,method,status,amount,reference)
    values ($1,'CHARGE','CASH','PENDING',35000,'late')
  `, [placed.id]), /QR order cancelled/);
  await db.query("update public.table_sessions set closed_at = now() where id = $1", [tableSession.id]);
  assert.equal(await track(tableSession, placed.id), null);
  await assert.rejects(checkout(tableSession, randomUUID(), [item()]), /INVALID_SESSION/);
});
