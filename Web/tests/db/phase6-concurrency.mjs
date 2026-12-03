import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";
import pg from "pg";
import { applyTestMigrations } from "./setup.mjs";

const { Client } = pg;
const host = "127.0.0.1";

async function freePort() {
  const server = createServer();
  await new Promise((ready, reject) => {
    server.once("error", reject);
    server.listen(0, host, ready);
  });
  const port = server.address().port;
  await new Promise((done) => server.close(done));
  return port;
}

function run(bin, file, args) {
  const executable = join(bin, file + (process.platform === "win32" ? ".exe" : ""));
  const result = spawnSync(executable, args, { windowsHide: true, encoding: "utf8", timeout: 30_000 });
  assert.equal(result.status, 0, `${file}: ${result.error?.message ?? result.stderr ?? ""}\n${result.stdout ?? ""}`);
}

test("PostgreSQL serializes inventory holds, retries and concurrent employee transitions", async (t) => {
  assert.ok(process.env.PHASE6_TEST_PG_BIN, "Set PHASE6_TEST_PG_BIN to a PostgreSQL binary directory");
  const bin = resolve(process.env.PHASE6_TEST_PG_BIN);
  const tempRoot = await realpath(tmpdir());
  const root = await mkdtemp(join(tempRoot, "hien-phase6-concurrency-"));
  const data = join(root, "data");
  const clients = [];
  let started = false;
  t.after(async () => {
    await Promise.allSettled(clients.map((connection) => connection.end()));
    if (started) run(bin, "pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
    const target = await realpath(root);
    assert.equal(dirname(target), tempRoot);
    assert.ok(basename(target).startsWith("hien-phase6-concurrency-"));
    await rm(target, { recursive: true });
  });

  const port = await freePort();
  const user = "phase6_test";
  run(bin, "initdb", ["-D", data, "-U", user, "-A", "trust", "--no-locale", "--no-sync", "-E", "UTF8"]);
  run(bin, "pg_ctl", ["-D", data, "-l", join(root, "postgres.log"), "-o", `-p ${port} -h ${host}`, "-w", "start"]);
  started = true;
  for (let index = 0; index < 3; index++) {
    const connection = new Client({ host, port, user, database: "postgres", statement_timeout: 10_000 });
    await connection.connect();
    clients.push(connection);
  }

  const [control, first, second] = clients;
  const { rows: [{ server_version: version }] } = await control.query("show server_version");
  t.diagnostic(`PostgreSQL ${version} on loopback, with independent client connections`);
  await control.query("create publication supabase_realtime");
  await applyTestMigrations((sql) => control.query(sql));
  assert.deepEqual((await control.query("select tablename from pg_publication_tables where pubname='supabase_realtime'")).rows,
    [{ tablename: "order_feed" }]);
  await control.query(await readFile(new URL("../../supabase/seed.sql", import.meta.url), "utf8"));
  const { rows: [{ id: productId }] } = await control.query("select id from public.products where active");
  await control.query("update public.ingredients set on_hand = 25 where code = 'CF'");

  const sessions = [];
  for (const [index, code] of ["B01", "B02"].entries()) {
    const hash = String(index + 1).repeat(64);
    const { rows: [{ id }] } = await control.query(`
      insert into public.table_sessions(table_id,token_hash,expires_at)
      select id,$1,now()+interval '1 hour' from public.dining_tables where code = $2 returning id
    `, [hash, code]);
    sessions.push({ id, hash, key: randomUUID() });
  }
  for (const connection of [first, second]) await connection.query("set role service_role");
  const { rows: [{ pid: firstPid }] } = await first.query("select pg_backend_pid() as pid");
  const { rows: [{ pid: secondPid }] } = await second.query("select pg_backend_pid() as pid");
  assert.notEqual(firstPid, secondPid);

  const item = { productId, variantId: null, quantity: 1, toppings: [], sugar: "DEFAULT", ice: "DEFAULT", note: "" };
  async function checkout(connection, session, quote = null) {
    const { rows: [{ data }] } = await connection.query(
      "select public.phase6_checkout($1,$2,$3,$4,$5) as data",
      [session.hash, session.id, session.key, JSON.stringify([item]), quote],
    );
    return data;
  }
  async function assertBlocked() {
    for (let attempt = 0; attempt < 100; attempt++) {
      const { rows } = await control.query("select wait_event_type from pg_stat_activity where pid = $1", [secondPid]);
      if (rows[0]?.wait_event_type === "Lock") return;
      await setTimeout(30);
    }
    assert.fail("The second backend did not wait on a row lock");
  }
  async function stock() {
    return (await control.query(`
      select on_hand::int,reserved::int,(select count(*)::int from public.orders) orders
      from public.ingredients where code='CF'
    `)).rows[0];
  }

  const quotes = await Promise.all([checkout(first, sessions[0]), checkout(second, sessions[1])]);
  await first.query("begin");
  const winner = await checkout(first, sessions[0], quotes[0].quote.id);
  const contender = checkout(second, sessions[1], quotes[1].quote.id).then(() => null, (error) => error);
  await assertBlocked();
  await first.query("commit");
  assert.equal(winner.kind, "order");
  assert.equal((await contender)?.message, "OUT_OF_STOCK");
  assert.deepEqual(await stock(), { on_hand: 25, reserved: 25, orders: 1 });

  await control.query("update public.ingredients set on_hand = 50 where code = 'CF'");
  const review = await checkout(first, sessions[1]);
  await first.query("begin");
  const placed = await checkout(first, sessions[1], review.quote.id);
  const retry = checkout(second, sessions[1], review.quote.id).then((order) => order, () => null);
  await assertBlocked();
  await first.query("commit");
  assert.equal((await retry)?.order.id, placed.order.id);
  assert.deepEqual(await stock(), { on_hand: 50, reserved: 50, orders: 2 });

  for (const [connection, role] of [[first,"MANAGER"],[second,"ADMIN"]]) {
    const id = randomUUID();
    await control.query("insert into auth.users(id,email_confirmed_at) values ($1,now())", [id]);
    await control.query("insert into public.profiles(id,full_name,role,active) values ($1,$2,$2,true)", [id,role]);
    await connection.query("set role authenticated");
    await connection.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub:id })]);
  }
  const move = (connection, expected, target) => connection.query(
    "select public.phase7_transition($1,$2,$3,$4) as status", [placed.order.id,expected,target,"Kiểm thử cạnh tranh"]);
  await first.query("begin");
  assert.equal((await move(first,"PENDING","ACCEPTED")).rows[0].status,"ACCEPTED");
  const competingAccept = move(second,"PENDING","ACCEPTED").then(() => null,(error) => error);
  await assertBlocked();
  await first.query("commit");
  assert.equal((await competingAccept)?.message,"ORDER_CHANGED");
  await first.query("begin");
  assert.equal((await move(first,"ACCEPTED","CANCELLED")).rows[0].status,"CANCELLED");
  const competingCancel = move(second,"ACCEPTED","CANCELLED").then(() => null,(error) => error);
  await assertBlocked();
  await first.query("commit");
  assert.equal((await competingCancel)?.message,"ORDER_CHANGED");
  assert.deepEqual(await stock(), { on_hand:50,reserved:25,orders:2 });
  assert.equal((await control.query("select count(*)::int as n from public.audit_logs where entity_id=$1 and action='ORDER_TRANSITION'",[placed.order.id])).rows[0].n,2);

  await t.test("Phase 8 payment versus expiration with independent connections", async () => {
    for (const connection of [first, second]) await connection.query("set role service_role");
    const simulate = async (connection, session, orderId, key) => (await connection.query(
      "select public.phase8_customer_payment($1,$2,$3,'QR_SUCCESS') as payment", [session.hash,orderId,key],
    )).rows[0].payment;
    const expireOrders = async (connection) => (await connection.query("select public.phase6_release_expired(100) as n")).rows[0].n;
    const expireAt = (id, seconds) => control.query(
      "update public.orders set reservation_expires_at=clock_timestamp()+($2::int * interval '1 second') where id=$1", [id,seconds]);

    // Payment takes the lock before the deadline. Cron runs after the deadline while
    // the payment transaction is still open, and again after it commits.
    const paidOrder = winner.order;
    await expireAt(paidOrder.id, 3);
    const payKey = randomUUID();
    await first.query("begin");
    const paid = await simulate(first, sessions[0], paidOrder.id, payKey);
    assert.equal(paid.status, "CONFIRMED");
    const repeated = simulate(second, sessions[0], paidOrder.id, payKey).then((result) => result, (error) => error);
    await assertBlocked();
    await control.query(`select pg_sleep(greatest(0, extract(epoch from reservation_expires_at-clock_timestamp()))+0.05)
      from public.orders where id=$1`, [paidOrder.id]);
    assert.equal(await expireOrders(control), 0);
    await first.query("commit");
    assert.deepEqual(await repeated, paid);
    assert.equal(await expireOrders(second), 0);

    // On another order Cron holds the lock before the payment request reaches it.
    const expiringSession = { ...sessions[1], key: randomUUID() };
    const price = await checkout(first, expiringSession);
    const expiring = (await checkout(first, expiringSession, price.quote.id)).order;
    await expireAt(expiring.id, -1);
    await first.query("begin");
    assert.equal(await expireOrders(first), 1);
    const late = simulate(second, expiringSession, expiring.id, randomUUID()).then(() => null, (error) => error);
    await assertBlocked();
    await first.query("commit");
    assert.equal((await late)?.message, "PAYMENT_CLOSED");
    assert.equal(await expireOrders(second), 0);
    const { rows } = await control.query(`select o.id,o.status,
      (select count(*)::int from public.payments p where p.order_id=o.id) payments,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id where p.order_id=o.id) vouchers,
      (select count(*)::int from public.reservations r where r.order_id=o.id and status='HELD') held,
      (select count(*)::int from public.audit_logs a where a.entity_id=o.id and action='QR_RESERVATION_EXPIRED') expirations
      from public.orders o where o.id=any($1)`, [[paidOrder.id, expiring.id]]);
    const byId = Object.fromEntries(rows.map(({ id, ...row }) => [id, row]));
    assert.deepEqual(byId[paidOrder.id], { status:"PENDING", payments:1, vouchers:1, held:5, expirations:0 });
    assert.deepEqual(byId[expiring.id], { status:"CANCELLED", payments:0, vouchers:0, held:0, expirations:1 });
    assert.deepEqual(await stock(), { on_hand:50,reserved:25,orders:3 });
  });

  await t.test("Phase 9 concurrent posting and concurrent preparation both commit once", async () => {
    await control.query("update public.profiles set role='WAREHOUSE' where role='MANAGER'");
    for (const connection of [first, second]) await connection.query("set role authenticated");
    const inventoryWrite = async (connection, action, row) => (await connection.query(
      "select public.phase9_inventory_write($1,$2) as id", [action, row],
    )).rows[0].id;
    const { rows: [{ supplier, coffee }] } = await control.query(`select
      (select id from public.suppliers where code='DEMO-NCC') supplier,
      (select id from public.ingredients where code='CF') coffee`);
    const receipt = randomUUID();
    await inventoryWrite(first, "savePurchase", { id: receipt, revision: 0, supplierId: supplier,
      items: [{ ingredientId: coffee, quantity: "0.05", unit: "kg", unitPrice: "400000" }] });
    const post = (connection) => inventoryWrite(connection, "postPurchase", { id: receipt, revision: 1 });
    await first.query("begin");
    assert.equal(await post(first), receipt);
    const postRetry = post(second).then((id) => id, (error) => error);
    await assertBlocked();
    await first.query("commit");
    assert.equal(await postRetry, receipt);
    assert.deepEqual(await stock(), { on_hand:100,reserved:25,orders:3 });
    assert.deepEqual((await control.query(`select avg_cost::text as cost,
      (select count(*)::int from public.stock_movements where receipt_id=$1) movements,
      (select count(*)::int from public.audit_logs where entity_id=$1 and action='PURCHASE_POSTED') audit
      from public.ingredients where id=$2`, [receipt, coffee])).rows[0], { cost: "300.00000000", movements: 1, audit: 1 });

    await control.query("update public.profiles set role='STAFF' where role='WAREHOUSE'");
    const orderId = winner.order.id;
    const transition = async (connection, expected, target) => (await connection.query(
      "select public.phase7_transition($1,$2,$3,null) as status", [orderId, expected, target],
    )).rows[0].status;
    assert.equal(await transition(first, "PENDING", "ACCEPTED"), "ACCEPTED");
    await first.query("begin");
    assert.equal(await transition(first, "ACCEPTED", "PREPARING"), "PREPARING");
    const preparationRetry = transition(second, "ACCEPTED", "PREPARING").then((status) => status, (error) => error);
    await assertBlocked();
    await first.query("commit");
    assert.equal(await preparationRetry, "PREPARING");
    assert.deepEqual(await stock(), { on_hand:75,reserved:0,orders:3 });
    const { rows: [issue] } = await control.query(`select
      (select count(*)::int from public.reservations where order_id=$1 and status='CONSUMED') consumed,
      (select count(*)::int from public.stock_movements where order_id=$1 and type='OUT') movements,
      (select count(*)::int from public.audit_logs where entity_id=$1 and metadata->>'to'='PREPARING') audit,
      (select sum(value)::text from public.stock_movements where order_id=$1 and ingredient_id=$2) coffee_cost,
      (select count(*)::int from public.accounting_events where order_id=$1) accounting`, [orderId, coffee]);
    assert.deepEqual(issue, { consumed: 5, movements: 5, audit: 1, coffee_cost: "7500", accounting: 0 });
  });

  await t.test("Phase 10 concurrent completion posts one sale and no additional stock or receipt", async () => {
    const orderId = winner.order.id;
    const transition = async (connection, expected, target) => (await connection.query(
      "select public.phase7_transition($1,$2,$3,null) as status", [orderId, expected, target],
    )).rows[0].status;
    await transition(first, "PREPARING", "READY");
    await transition(first, "READY", "SERVED");
    const snapshot = async () => (await control.query(`select
      (select count(*)::int from public.invoices where order_id=$1) invoices,
      (select count(*)::int from public.accounting_events where order_id=$1) events,
      (select count(*)::int from public.stock_movements where order_id=$1) movements,
      (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id where p.order_id=$1) receipts,
      (select count(*)::int from public.audit_logs where entity_id=$1 and metadata->>'to'='COMPLETED') audit`, [orderId])).rows[0];
    assert.deepEqual(await snapshot(), { invoices: 0, events: 0, movements: 5, receipts: 1, audit: 0 });
    const holdsAndStock = await stock();
    await first.query("begin");
    assert.equal(await transition(first, "SERVED", "COMPLETED"), "COMPLETED");
    const retry = transition(second, "SERVED", "COMPLETED").then((status) => status, (error) => error);
    await assertBlocked();
    assert.deepEqual(await snapshot(), { invoices: 0, events: 0, movements: 5, receipts: 1, audit: 0 });
    await first.query("commit");
    assert.equal(await retry, "COMPLETED");
    assert.equal(await transition(first, "SERVED", "COMPLETED"), "COMPLETED");
    assert.deepEqual(await snapshot(), { invoices: 1, events: 2, movements: 5, receipts: 1, audit: 1 });
    assert.deepEqual(await stock(), holdsAndStock);
  });
});
