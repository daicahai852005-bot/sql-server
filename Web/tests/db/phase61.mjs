import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

test("Phase 6.1 demo is additive and checkout reserves exact size, sugar, ice and topping quantities", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());
  const script = (name) => readFile(new URL(`../../supabase/${name}`, import.meta.url), "utf8");
  await db.exec(await script("seed.sql"));
  await db.exec(await script("backfill_phase5_menu_images.sql"));
  const customization = await script("seed_phase61_customization.sql");
  await db.exec(`
    update public.products set description = 'Mô tả của cửa hàng' where name='Bạc xỉu';
    insert into public.product_variants(product_id,name,price_delta)
      select id,'M',6000 from public.products where name='Bạc xỉu';
  `);
  const products = () => db.query("select name,base_price,image_url,active,available from public.products order by name");
  const inventory = () => db.query("select code,on_hand,reserved,avg_cost from public.ingredients order by code");
  const history = () => db.query("select code,total from public.purchase_receipts order by code");
  const beforeProducts = (await products()).rows;
  const beforeInventory = (await inventory()).rows;
  const beforeHistory = (await history()).rows;
  await db.exec(customization);
  assert.deepEqual((await products()).rows, beforeProducts);
  assert.deepEqual((await history()).rows, beforeHistory);
  const current = (await inventory()).rows;
  assert.deepEqual(current.filter(({ code }) => beforeInventory.some((old) => old.code === code)), beforeInventory);
  assert.ok(current.filter(({ code }) => code.startsWith("DEMO61_")).every(({ on_hand, avg_cost }) => +on_hand === 0 && +avg_cost === 0));
  const counts = () => db.query(`select (select count(*) from public.recipes) recipes,
    (select count(*) from public.recipe_items) items, (select count(*) from coffee_private.recipe_customizations) options,
    (select count(*) from public.product_toppings) links`);
  const first = (await counts()).rows[0];
  assert.equal(+first.recipes, 13);
  await db.exec(customization);
  assert.deepEqual((await counts()).rows[0], first);
  assert.equal((await db.query(`select description,price_delta from public.products p
    join public.product_variants v on p.id=v.product_id where p.name='Bạc xỉu' and v.name='M'`)).rows[0].description, "Mô tả của cửa hàng");
  assert.equal(+(await db.query(`select price_delta from public.products p
    join public.product_variants v on p.id=v.product_id where p.name='Bạc xỉu' and v.name='M'`)).rows[0].price_delta, 6000);

  const hash = createHash("sha256").update(randomUUID()).digest("hex");
  const session = (await db.query(`insert into public.table_sessions(table_id,token_hash,expires_at)
    select id,$1,now()+interval '1 hour' from public.dining_tables where code='B03' returning id`, [hash])).rows[0].id;
  const variants = (await db.query(`select p.name as drink,v.name,v.id,p.id as product
    from public.products p join public.product_variants v on p.id=v.product_id`)).rows;
  const size = (drink, name) => variants.find((variant) => variant.drink === drink && variant.name === name);
  const toppings = Object.fromEntries((await db.query("select name,id from public.toppings")).rows.map(({ name, id }) => [name, id]));
  function line(drink, name, options = {}) {
    const variant = size(drink, name);
    return { productId: variant.product, variantId: variant.id, quantity: 1, sugar: "DEFAULT", ice: "DEFAULT", note: "", toppings: [], ...options };
  }
  const key = randomUUID();
  const checkout = (items, quote = null) => db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return (await tx.query("select public.phase6_checkout($1,$2,$3,$4,$5) as value", [hash, session, key, items, quote])).rows[0].value;
  });
  const coffee = line("Cà phê sữa", "L", {
    sugar: "NONE", ice: "MORE", toppings: [{ id: toppings["Thạch cà phê"], quantity: 1 }],
  });
  const matcha = line("Matcha Latte", "M", {
    quantity: 2, sugar: "PCT_70", ice: "NONE", note: "Mang ra bàn",
    toppings: [{ id: toppings["Trân châu"], quantity: 1 }, { id: toppings["Kem sữa"], quantity: 1 }],
  });
  await assert.rejects(checkout([coffee]), /OUT_OF_STOCK/);
  await assert.rejects(checkout([matcha]), /PRODUCT_UNAVAILABLE/);
  const restock = await script("stock_phase61_customization.sql");
  await db.exec(restock);
  const stocked = (await inventory()).rows;
  await db.exec(restock);
  assert.deepEqual((await inventory()).rows, stocked);
  assert.deepEqual(stocked.filter(({ code }) => beforeInventory.some((old) => old.code === code)), beforeInventory);
  const postedReceipt = (await db.query(`
    select p.status, p.total, count(pi.id)::int as lines, sum(pi.line_total) as line_total,
      (select count(*)::int from public.stock_movements where receipt_id=p.id and type='IN') as movements,
      (select count(*)::int from public.cash_vouchers where receipt_id=p.id) as cash
    from public.purchase_receipts p join public.purchase_items pi on pi.receipt_id=p.id
    where p.code='DEMO61-RESTOCK' group by p.id
  `)).rows[0];
  assert.equal(postedReceipt.status, "POSTED");
  assert.deepEqual([postedReceipt.total, postedReceipt.line_total, postedReceipt.lines, postedReceipt.movements, postedReceipt.cash].map(Number),
    [653750, 653750, 11, 11, 0]);
  await db.exec(`
    update public.products set active=true where name in ('Matcha Latte', 'Bạc xỉu');
  `);
  await assert.rejects(checkout([line("Bạc xỉu", "S", { sugar: "PCT_30" })]), /INVALID_OPTION/);
  await assert.rejects(checkout([{ ...matcha, ice: "PCT_50" }]), /INVALID_CART/);
  const quote = await checkout([coffee, matcha]);
  assert.equal(quote.quote.total, "180000");
  const hold = (await checkout([coffee, matcha], quote.quote.id)).order;
  assert.equal(hold.total, "180000");
  assert.equal((await checkout([matcha, coffee], quote.quote.id)).order.id, hold.id);
  const saved = Object.fromEntries(hold.lines.map((item) => [item.variant, item]));
  assert.deepEqual([saved.L.sugar, saved.L.ice, saved.M.sugar, saved.M.ice, saved.M.note], ["NONE", "MORE", "PCT_70", "NONE", "Mang ra bàn"]);
  const snapshots = (await db.query(`
    select l.variant_snapshot as variant,i.code,n.quantity from public.order_recipe_snapshots n
    join public.order_items l on l.id=n.order_item_id join public.ingredients i on i.id=n.ingredient_id
    where l.order_id=$1 and i.code in ('MILK','ICE','DEMO61_SUGAR','DEMO61_FOAM','DEMO61_PEARLS','DEMO61_JELLY','DEMO61_MATCHA')
    order by l.variant_snapshot,i.code
  `, [hold.id])).rows;
  assert.deepEqual(snapshots.map(({ variant, code, quantity }) => [variant, code, +quantity]), [
    ["L","DEMO61_JELLY",25], ["L","ICE",252], ["L","MILK",45],
    ["M","DEMO61_FOAM",50], ["M","DEMO61_MATCHA",7.5], ["M","DEMO61_PEARLS",60], ["M","DEMO61_SUGAR",21],
  ]);
  const holds = (await db.query(`select i.code,i.on_hand,i.reserved,r.qty from public.reservations r
    join public.ingredients i on i.id=r.ingredient_id where r.order_id=$1`, [hold.id])).rows;
  assert.equal(holds.find(({ code }) => code === "DEMO61_SUGAR").on_hand, "1000.000000");
  assert.ok(holds.every(({ reserved, qty }) => reserved === qty));
  const ledger = (await db.query(`select (select count(*) from public.orders) orders,
    (select count(*) from public.payments) payments, (select count(*) from public.invoices) invoices,
    (select count(*) from public.accounting_events) accounting`)).rows[0];
  assert.deepEqual(Object.values(ledger).map(Number), [1, 0, 0, 0]);
});
