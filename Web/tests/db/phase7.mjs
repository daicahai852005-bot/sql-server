import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

test("employee workflow scopes orders, preserves snapshots, locks lifecycle changes and releases unused stock", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());
  const seed = (file) => readFile(new URL(`../../supabase/${file}`, import.meta.url), "utf8");
  await db.exec(await seed("seed.sql"));
  await db.exec(await seed("seed_phase61_customization.sql"));
  await db.exec(await seed("stock_phase61_customization.sql"));
  const path = ["PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED", "COMPLETED"];
  for (const [index, stage] of path.entries()) {
    const at = (to) => db.query("select coffee_private.phase7_edge($1,$2) as legal", [stage, to]);
    assert.equal((await at(stage)).rows[0].legal, false);
    if (index + 1 < path.length) assert.equal((await at(path[index + 1])).rows[0].legal, true);
    if (index > 0) assert.equal((await at(path[index - 1])).rows[0].legal, false);
  }
  const roles = ["ADMIN", "MANAGER", "STAFF", "CASHIER", "WAREHOUSE", "ACCOUNTANT", "INACTIVE"];
  const actors = Object.fromEntries(roles.map((role) => [role, randomUUID()]));
  for (const role of roles) {
    await db.query("insert into auth.users(id,email_confirmed_at) values ($1,now())", [actors[role]]);
    await db.query("insert into public.profiles(id,full_name,role,active) values ($1,$2,$3,$4)",
      [actors[role], `${role} kiểm thử`, role === "INACTIVE" ? "ADMIN" : role, role !== "INACTIVE"]);
  }

  function scoped(role, statement, args = []) {
    return db.transaction(async (tx) => {
      if (actors[role]) {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({ sub: actors[role] })]);
      } else if (role === "anon") await tx.exec("set local role anon");
      else await tx.exec("set local role service_role");
      return (await tx.query(statement, args)).rows[0]?.value;
    });
  }
  const list = (role, args = [null, null, null, null, null, false, false, 1]) =>
    scoped(role, "select public.phase7_orders($1,$2,$3,$4,$5,$6,$7,$8) as value", args);
  const detail = (role, id) => scoped(role, "select public.phase7_order_detail($1) as value", [id]);
  const transition = (role, id, from, to, reason = null) =>
    scoped(role, "select public.phase7_transition($1,$2,$3,$4) as value", [id, from, to, reason]);
  const stock = async () => (await db.query("select code,on_hand,reserved from public.ingredients order by code")).rows;
  const feed = (role) => scoped(role, "select revision::int as value from public.order_feed");
  const menu = (await db.query(`select p.id, v.id as variant, t.id as topping
    from public.products p join public.product_variants v on v.product_id=p.id and v.name='L'
    join public.product_toppings pt on pt.product_id=p.id join public.toppings t on t.id=pt.topping_id
    where p.name='Cà phê sữa' and t.name='Thạch cà phê'`)).rows[0];
  const item = { productId:menu.id, variantId:menu.variant, quantity:2, sugar:"PCT_30", ice:"LESS",
    note:"Đem ra bàn", toppings:[{id:menu.topping,quantity:1}] };
  async function open(code) {
    const token = createHash("sha256").update(randomUUID()).digest("hex");
    const sr = (await db.query(`insert into public.table_sessions(table_id,token_hash,expires_at)
      select id,$1,now()+interval '2 hours' from public.dining_tables where code=$2 returning id,table_id`, [token, code])).rows[0];
    return { token, ...sr };
  }
  const qr = await open("B03");
  const other = await open("B04");
  async function place(session) {
    const key = randomUUID();
    const checkout = (quote) => scoped("service_role", "select public.phase6_checkout($1,$2,$3,$4,$5) as value",
      [session.token, session.id, key, [item], quote]);
    return (await checkout((await checkout(null)).quote.id)).order;
  }
  const track = (id, session = qr) => scoped("service_role", "select public.phase6_track_order($1,$2) as value", [session.token, id]);

  for (const role of ["anon","WAREHOUSE","ACCOUNTANT","INACTIVE"]) await assert.rejects(list(role), { code:"42501" });
  assert.equal(await feed("WAREHOUSE"), undefined);
  await assert.rejects(feed("anon"), { code:"42501" });
  await assert.rejects(scoped("STAFF", "update public.order_feed set revision = 0"), { code:"42501" });
  const initialStock = await stock();
  const revision = await feed("MANAGER");
  const order = await place(qr);
  assert.equal(await feed("STAFF"), revision+1);
  const listed = await list("ADMIN");
  assert.equal(listed.counts.PENDING, 1);
  assert.deepEqual(listed.orders.map(({ id,table,status,quantity,total }) => [id,table,status,quantity,total]), [[order.id,"B03","PENDING",2,"100000"]]);
  assert.equal(listed.pendingRecent[0].id,order.id);
  assert.equal((await list("CASHIER",[order.code.slice(-4),"B03","PENDING","UNPAID",null,true,false,1])).orders.length,1);
  assert.equal((await list("MANAGER",[null,"B04",null,null,null,false,false,1])).orders.length,0);
  assert.equal((await list("MANAGER",[null,null,null,"PAID",null,false,false,1])).orders.length,0);
  assert.equal((await list("MANAGER",[null,null,null,null,"2000-01-01",false,false,1])).orders.length,0);

  await db.query("update public.products set base_price = 52000 where id=$1", [menu.id]);
  await db.query("update public.toppings set price = 8000 where id=$1", [menu.topping]);
  const stored = await detail("ADMIN",order.id);
  assert.equal(stored.lines[0].unitPrice,"45000");
  assert.equal(stored.lines[0].toppings[0].price,"5000");
  assert.deepEqual([stored.lines[0].variant,stored.lines[0].sugar,stored.lines[0].ice,stored.lines[0].note],
    ["L","PCT_30","LESS","Đem ra bàn"]);
  assert.equal(await track(order.id, other), null);
  await assert.rejects(transition("CASHIER", order.id, "PENDING", "ACCEPTED"), { code:"42501" });
  await assert.rejects(transition("WAREHOUSE", order.id, "PENDING", "ACCEPTED"), { code:"42501" });
  await assert.rejects(transition("MANAGER", order.id, "PENDING", "READY"), /INVALID_TRANSITION/);
  await assert.rejects(scoped("ADMIN","select public.phase5_table_session($1,'rotate',$2,$3) as value",
    [qr.table_id,qr.id,"b".repeat(64)]), /TABLE_HAS_ORDERS/);
  await assert.rejects(scoped("ADMIN","select public.phase5_save_table($1,'B03',false) as value",[qr.table_id]),/TABLE_HAS_ORDERS/);
  assert.equal(await transition("STAFF", order.id, "PENDING", "ACCEPTED"), "ACCEPTED");
  await assert.rejects(transition("MANAGER", order.id, "PENDING", "ACCEPTED"), /ORDER_CHANGED/);
  await assert.rejects(transition("ADMIN", order.id, "ACCEPTED", "PREPARING"), /PAYMENT_REQUIRED/);
  await assert.rejects(transition("ADMIN", order.id, "ACCEPTED", "CANCELLED", " "), /REASON_REQUIRED/);
  const accepted = await track(order.id);
  assert.equal(accepted.reservationExpiresAt, order.reservationExpiresAt);
  assert.equal(accepted.paymentStatus, "UNPAID");
  assert.deepEqual(accepted.timeline.map((event) => event.status), ["PENDING", "ACCEPTED"]);
  assert.equal(accepted.timeline[1].employee, undefined);
  assert.equal((await detail("MANAGER",order.id)).timeline[1].employee,"STAFF kiểm thử");
  assert.equal(await transition("ADMIN", order.id, "ACCEPTED", "CANCELLED", "Khách đổi ý"), "CANCELLED");
  await assert.rejects(transition("MANAGER", order.id, "ACCEPTED", "CANCELLED", "Hai lần"), /ORDER_CHANGED/);
  assert.deepEqual(await stock(), initialStock);
  assert.equal((await detail("ADMIN",order.id)).timeline.at(-1).reason,"Khách đổi ý");
  assert.equal((await track(order.id)).timeline.at(-1).reason,undefined);
  assert.equal(await detail("STAFF",order.id),null);
  assert.equal((await list("MANAGER",[null,null,"CANCELLED",null,null,false,true,1])).orders[0].id,order.id);
  await scoped("ADMIN","select public.phase5_table_session($1,'close',$2,null) as value",[qr.table_id,qr.id]);
  assert.equal(await track(order.id),null);

  const paid = await place(other);
  const expiring = await place(other);
  const preparing = await place(other);
  await transition("MANAGER",paid.id,"PENDING","ACCEPTED");
  await transition("MANAGER",expiring.id,"PENDING","ACCEPTED");
  const noPrematureDocuments = (await db.query(`select
    (select count(*) from public.payments)::int as payments,(select count(*) from public.invoices)::int as invoices,
    (select count(*) from public.accounting_events)::int as accounting,
    (select count(*) from public.stock_movements where type='OUT')::int as consumed`)).rows[0];
  assert.deepEqual(noPrematureDocuments,{ payments:0,invoices:0,accounting:0,consumed:0 });
  // Synthetic existing payment/preparation states exercise protection at the workflow boundary.
  await db.query(`insert into public.payments(order_id,kind,method,status,amount,reference,confirmed_at)
    select id,'CHARGE','CASH','CONFIRMED',total,'test-paid',now() from public.orders where id=$1`,[paid.id]);
  await db.query("update public.orders set status='PREPARING' where id=$1",[preparing.id]);
  await assert.rejects(transition("CASHIER",paid.id,"ACCEPTED","PREPARING"),/FORBIDDEN/);
  await assert.rejects(transition("ADMIN",paid.id,"ACCEPTED","CANCELLED","Khách đổi ý"),/CANCELLATION_BLOCKED/);
  await assert.rejects(transition("ADMIN",preparing.id,"PREPARING","READY"),/STOCK_RESERVATION_MISMATCH/);
  await db.query("update public.orders set reservation_expires_at=now()-interval '1 minute' where id=any($1::uuid[])",[[paid.id,expiring.id,preparing.id]]);
  assert.equal(await scoped("service_role","select public.phase6_release_expired(50) as value"),1);
  assert.equal(await scoped("service_role","select public.phase6_release_expired(50) as value"),0);
  assert.equal((await track(expiring.id,other)).timeline.at(-1).expired,true);
  assert.equal((await track(paid.id,other)).status,"ACCEPTED");
  assert.equal((await track(preparing.id,other)).status,"PREPARING");
  const held = (await db.query("select distinct order_id from public.reservations where status='HELD' order by order_id")).rows.map(r=>r.order_id);
  assert.deepEqual(held,[paid.id,preparing.id].sort());
});
