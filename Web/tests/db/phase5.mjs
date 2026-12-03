import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

let db;
const manager = randomUUID();
const admin = randomUUID();
const otherEmployees = [
  ["STAFF", true], ["CASHIER", true], ["WAREHOUSE", true], ["ACCOUNTANT", true],
  ["ADMIN", false], ["MANAGER", false],
].map(([role, active]) => [randomUUID(), role, active]);
const digest = (value) => createHash("sha256").update(value).digest("hex");

before(async () => {
  db = await migratedTestDatabase();
  await db.exec(await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8"));
  for (const [id, role, active] of [[manager, "MANAGER", true], [admin, "ADMIN", true], ...otherEmployees]) {
    await db.query("insert into auth.users(id, email_confirmed_at) values ($1, now())", [id]);
    await db.query("insert into public.profiles(id, full_name, role, active) values ($1, $2, $2, $3)", [id, role, active]);
  }
});
after(async () => db?.close());

function queryAs(id, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec(id ? "set local role authenticated" : "set local role anon");
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(id ? { sub: id } : {})]);
    const { rows } = await tx.query(sql, params);
    return rows[0]?.value;
  });
}

const saveMenu = (kind, id, row, actor = manager) =>
  queryAs(actor, "select public.phase5_save_menu($1, $2, $3) as value", [kind, id, row]);
const saveTable = (id, code, active = true, actor = manager) =>
  queryAs(actor, "select public.phase5_save_table($1, $2, $3) as value", [id, code, active]);
const session = (table, action, hash = null, expected = null, actor = manager) =>
  queryAs(actor, "select public.phase5_table_session($1, $2, $3, $4) as value", [table, action, expected, hash]);
const resolve = (hash) => queryAs(null, "select public.phase5_resolve_session($1) as value", [hash]);
const menu = () => queryAs(null, "select public.phase5_public_menu() as value");

test("bundled images fill only missing seed photos without changing publication or recipe status", async () => {
  const inspect = await readFile(new URL("../../supabase/verify_phase5_menu.sql", import.meta.url), "utf8");
  const backfill = await readFile(new URL("../../supabase/backfill_phase5_menu_images.sql", import.meta.url), "utf8");
  const { rows: before } = await db.query(inspect);
  assert.equal(before.length, 4);
  assert.ok(before.every(({ image }) => image === "missing"));
  assert.deepEqual(before.filter(({ product_active, has_valid_recipe }) => product_active || has_valid_recipe)
    .map(({ product, product_active, has_valid_recipe }) => [product, product_active, has_valid_recipe]), [
    ["Cà phê sữa", true, true],
  ]);

  const { rows: changed } = await db.query(backfill);
  assert.deepEqual(Object.fromEntries(changed.map(({ product, image_url }) => [product, image_url])), {
    "Bạc xỉu": "/images/hien/bac-xiu.webp",
    "Cà phê sữa": "/images/hien/ca-phe-sua.webp",
    "Matcha Latte": "/images/hien/matcha-latte.webp",
    "Trà đào cam sả": "/images/hien/tra-dao.webp",
  });
  const catalogState = ({ category, product, category_active, product_active, serving_enabled, base_price, has_valid_recipe }) =>
    [category, product, category_active, product_active, serving_enabled, base_price, has_valid_recipe];
  assert.deepEqual((await db.query(inspect)).rows.map(catalogState), before.map(catalogState));
  assert.deepEqual((await menu()).products.map(({ name, image }) => [name, image]), [
    ["Cà phê sữa", "/images/hien/ca-phe-sua.webp"],
  ]);

  const customImage = `menu-images/${randomUUID()}.webp`;
  await db.query("update public.products set image_url = $1 where name = 'Bạc xỉu'", [customImage]);
  const { rows: [other] } = await db.query(`
    insert into public.products(category_id, name, base_price, active)
    select id, 'Cà phê sữa', 35000, false from public.categories where name = 'Trà'
    returning id
  `);
  assert.deepEqual((await db.query(backfill)).rows, []);
  assert.deepEqual((await db.query("select image_url from public.products where name = 'Bạc xỉu' or id = $1 order by image_url nulls last", [other.id])).rows,
    [{ image_url: customImage }, { image_url: null }]);
});

test("catalog RPCs and image uploads deny anonymous, inactive, and unrelated roles", async () => {
  for (const actor of [null, ...otherEmployees.map(([id]) => id)]) {
    await assert.rejects(saveMenu("category", null, { name: "Unauthorized", active: true }, actor), { code: "42501" });
    await assert.rejects(queryAs(actor, "select public.phase5_admin_tables()"), { code: "42501" });
    await assert.rejects(queryAs(actor, "select public.phase5_admin_menu()"), { code: "42501" });
    await assert.rejects(queryAs(actor, "select public.phase5_save_table(null, 'PRIVATE', true)"), { code: "42501" });
    await assert.rejects(queryAs(actor, "select public.phase5_table_session($1, 'open', null, $2)", [randomUUID(), digest("private")]), { code: "42501" });
    await assert.rejects(queryAs(actor, "insert into storage.objects(bucket_id, name) values ('menu-images', $1)", [`${randomUUID()}.webp`]), { code: "42501" });
  }
  for (const actor of [admin, manager]) {
    await queryAs(actor, "insert into storage.objects(bucket_id, name) values ('menu-images', $1)", [`${randomUUID()}.webp`]);
    await assert.rejects(queryAs(actor, "insert into storage.objects(bucket_id, name) values ('menu-images', 'photo.svg')"), { code: "42501" });
    await assert.rejects(queryAs(actor, "update public.products set available = false"), { code: "42501" });
    await assert.rejects(queryAs(actor, "select token_hash from public.table_sessions"), { code: "42501" });
  }
  await assert.rejects(queryAs(null, "select name from public.products"), { code: "42501" });
});

test("ADMIN can manage the menu and dining tables through the Phase 5 RPCs", async () => {
  const categoryId = await saveMenu("category", null, { name: "Admin test", active: false }, admin);
  const catalog = await queryAs(admin, "select public.phase5_admin_menu() as value");
  assert.ok(catalog.categories.some(({ id, active }) => id === categoryId && !active));
  assert.ok(catalog.products.some(({ name }) => name === "Cà phê sữa"));

  const tableId = await saveTable(null, "ADMIN-TEST", true, admin);
  const hash = digest("admin session");
  const opened = await session(tableId, "open", hash, null, admin);
  const tables = await queryAs(admin, "select public.phase5_admin_tables() as value");
  assert.equal(tables.find(({ id }) => id === tableId).sessionId, opened.id);
  await session(tableId, "close", null, opened.id, admin);
  assert.deepEqual(await resolve(hash), { status: "closed" });
  assert.equal(await queryAs(admin, "select count(*)::int as value from public.table_sessions"), 0);
});

test("category edits, duplicate validation and product state preserve the public projection", async () => {
  await assert.rejects(saveMenu("category", null, { name: " ", active: true }), { code: "22023" });
  const categoryId = await saveMenu("category", null, { name: "Thử món", active: true });
  await assert.rejects(saveMenu("category", null, { name: " thử món ", active: true }), { code: "23505" });
  await saveMenu("category", categoryId, { name: "Món mùa đông", active: true });
  const fields = {
    name: "Đen nóng", active: true, available: true, categoryId,
    price: "39000", description: "Phin thủ công", image: "/images/hien/ca-phe-sua.webp", toppingIds: [],
  };
  await assert.rejects(saveMenu("product", null, { ...fields, price: "-1" }), { code: "22023" });
  await assert.rejects(saveMenu("product", null, { ...fields, price: "35000.5" }), { code: "22023" });
  await assert.rejects(saveMenu("product", null, { ...fields, categoryId: randomUUID() }), { code: "22023" });
  const id = await saveMenu("product", null, fields);
  await assert.rejects(saveMenu("product", null, fields), { code: "23505" });
  await saveMenu("product", id, { ...fields, price: "41000", name: "Đen phin" });
  const publicMenu = await menu();
  assert.ok(publicMenu.categories.some((category) => category.id === categoryId && category.name === "Món mùa đông"));
  assert.deepEqual(publicMenu.products.find((product) => product.id === id), {
    id, categoryId, name: "Đen phin", available: false, price: "41000", description: fields.description,
    image: fields.image, variants: [], toppings: [],
  });
  const base = publicMenu.products.find((product) => product.name === "Cà phê sữa");
  assert.equal(base.available, true);
  await saveMenu("product", id, { ...fields, active: false });
  assert.equal((await menu()).products.some((product) => product.id === id), false);
  await saveMenu("product", id, fields);
  await saveMenu("category", categoryId, { name: "Món mùa đông", active: false });
  assert.equal((await menu()).products.some((product) => product.id === id), false);
  const { rows } = await db.query("select count(*) from public.products where id = $1", [id]);
  assert.equal(Number(rows[0].count), 1);
});

test("variant and topping edits and associations honor availability, without exposing recipes", async () => {
  const { id, categoryId } = (await menu()).products.find((product) => product.name === "Cà phê sữa");
  const variantFields = { productId: id, name: "Cỡ lớn", price: "5000", active: true };
  const variant = await saveMenu("variant", null, variantFields);
  const topping = await saveMenu("topping", null, { name: "Thạch", price: "7000", active: true });
  await saveMenu("variant", variant, { ...variantFields, price: "6000" });
  await saveMenu("topping", topping, { name: "Thạch cà phê", price: "8000", active: true });
  const productFields = { name: "Cà phê sữa", price: "35000", categoryId, active: true, available: true, toppingIds: [topping] };
  await assert.rejects(saveMenu("product", id, { ...productFields, toppingIds: [randomUUID()] }), { code: "22023" });
  await saveMenu("product", id, productFields);
  const readProduct = async () => (await menu()).products.find((product) => product.id === id);
  let product = await readProduct();
  assert.deepEqual(product.variants, [{ id: variant, name: "Cỡ lớn", price: "6000", available: false }]);
  assert.deepEqual(product.toppings, [{ id: topping, name: "Thạch cà phê", price: "8000", available: false }]);
  await db.query("insert into public.topping_recipe_items values ($1, (select id from public.ingredients where code = 'CF'), 1)", [topping]);
  assert.equal((await readProduct()).toppings[0].available, true);
  await saveMenu("product", id, { ...productFields, available: false });
  assert.equal((await readProduct()).available, false);
  await saveMenu("variant", variant, { ...variantFields, active: false });
  await saveMenu("topping", topping, { name: "Thạch cà phê", price: "8000", active: false });
  product = await readProduct();
  assert.deepEqual(product.variants, []);
  assert.deepEqual(product.toppings, []);
  assert.doesNotMatch(JSON.stringify(await menu()), /ingredient|cost|supplier|token_hash|profile/i);
  await saveMenu("product", id, { ...productFields, toppingIds: [] });
  assert.equal((await queryAs(manager, "select public.phase5_admin_menu() as value")).products.find((value) => value.id === id).toppingIds.length, 0);
});

test("table lifecycle limits open sessions, rejects stale operations and limits the public response", async () => {
  const table = await saveTable(null, " patio-1 ");
  await assert.rejects(saveTable(null, "PATIO-1"), { code: "23505" });
  assert.equal(await saveTable(table, "PATIO-2"), table);
  await assert.rejects(session(table, "open", "not-a-hash"), { code: "22023" });
  const firstHash = digest("fixture first token");
  const first = await session(table, "open", firstHash);
  assert.equal(first.code, "PATIO-2");
  assert.equal((await resolve(firstHash)).status, "valid");
  assert.deepEqual(Object.keys(await resolve(firstHash)).sort(), ["code", "expiresAt", "status"]);
  assert.deepEqual(await resolve(digest("unknown")), { status: "invalid" });
  await assert.rejects(session(table, "open", digest("open twice")), { code: "23505" });
  const rotatedHash = digest("fixture replacement");
  const rotated = await session(table, "rotate", rotatedHash, first.id);
  assert.notEqual(rotated.id, first.id);
  assert.deepEqual(await resolve(firstHash), { status: "closed" });
  await assert.rejects(session(table, "close", null, first.id), { code: "23505" });
  await session(table, "close", null, rotated.id);
  assert.deepEqual(await resolve(rotatedHash), { status: "closed" });

  const expiredHash = digest("expired");
  const expired = await session(table, "open", expiredHash);
  await db.query("update public.table_sessions set expires_at = now() - interval '1 second' where id = $1", [expired.id]);
  assert.deepEqual(await resolve(expiredHash), { status: "expired" });
  assert.equal((await queryAs(manager, "select public.phase5_admin_tables() as value")).find(({ id }) => id === table).sessionStatus, "expired");
  const finalHash = digest("final token");
  await session(table, "open", finalHash);
  assert.deepEqual(await resolve(expiredHash), { status: "expired" });
  const { rows } = await db.query("select token_hash from public.table_sessions where table_id = $1 and closed_at is null", [table]);
  assert.deepEqual(rows, [{ token_hash: finalHash }]);
  await saveTable(table, "PATIO-2", false);
  assert.deepEqual(await resolve(finalHash), { status: "closed" });
  await assert.rejects(session(table, "open", digest("inactive")), { code: "23514" });
});
