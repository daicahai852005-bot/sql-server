// Run from Web after building. All writes are confined to a fresh local SQL database.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import sql from "mssql/msnodesqlv8.js";

const database = "BienRegression_" + randomBytes(8).toString("hex");
const connectionString = "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=" +
  database + ";Trusted_Connection=yes;TrustServerCertificate=yes";
const sqlcmd = (name, args, input) => execFileSync("sqlcmd.exe",
  ["-S", "lpc:localhost", "-E", "-C", "-d", name, "-f", "65001", "-b", ...args],
  { input, windowsHide: true, stdio: ["pipe", "ignore", "inherit"] });
const env = { ...process.env, HIEN_SQL_CONNECTION: connectionString, HIEN_SQLSERVER: "1",
  HIEN_QR_PUBLIC_ORIGIN: "https://checkout.example", PAYOS_ENABLED: "0" };
const email = database + "@example.test", password = randomBytes(20).toString("hex");
let server, db, origin, token;

async function staff(path, body) {
  const response = await fetch(origin + "/api/staff-sql/" + path, {
    method: body ? "POST" : "GET", body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
  });
  const { data, error } = await response.json();
  assert.equal(response.status, 200, path + " " + error?.code);
  return data;
}

async function submit({ cookie, cart }) {
  const response = await fetch(origin + "/api/orders", {
    method: "POST", body: JSON.stringify(cart), signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", Origin: origin, Cookie: "__Host-hien-table=" + cookie },
  });
  return { status: response.status, ...await response.json() };
}

async function checkOrders() {
  const { products } = (await (await fetch(origin + "/api/menu")).json()).data;
  const product = products.find(p => p.available && p.recipes.some(r => r.variantId === null));
  assert.ok(product);
  const tables = (await staff("tables")).filter(t => t.sessionStatus === "closed").slice(0, 6);
  assert.equal(tables.length, 6);
  const guests = [];
  for (const table of tables) {
    const qr = await staff("tables/" + table.id + "/session", { expected: null, intent: "open" });
    const { sessionId } = (await staff("tables")).find(t => t.id === table.id);
    const cookie = new URL(qr.url).searchParams.get("table");
    guests.push({ cookie, cart: { sessionId, items: [{ productId: product.id, variantId: null, quantity: 1,
      sugar: "DEFAULT", ice: "DEFAULT", note: "", toppings: [] }] } });
  }
  for (const scenario of ["three", "six", "repeat", "lastCup"]) {
    const buyers = guests.slice(0, scenario === "three" ? 3 : scenario === "repeat" ? 1 : 6);
    await Promise.all(buyers.map(async guest => {
      guest.cart = { ...guest.cart, key: randomUUID(), quote: null };
      const result = await submit(guest);
      assert.equal(result.data?.kind, "quote", result.error?.code);
      guest.cart.quote = result.data.quote.id;
    }));
    const calls = scenario === "repeat" ? Array(6).fill(buyers[0]) : buyers;
    const start = Date.now();
    const results = await Promise.all(calls.map(submit));
    const expected = scenario === "lastCup" ? 1 : buyers.length;
    const success = results.filter(r => r.status === 200 && r.data?.kind === "order");
    assert.equal(success.length, scenario === "lastCup" ? 1 : calls.length);
    if (scenario === "lastCup") {
      assert.equal(results.filter(r => r.status === 409 && r.error?.code === "OUT_OF_STOCK").length, 5);
    }
    const ids = new Set(success.map(r => r.data.order.id));
    assert.equal(ids.size, expected);
    const { recordset: pending } = await db.request().query("SELECT id FROM dbo.orders WHERE status='PENDING'");
    assert.equal(pending.length, expected);
    const { recordset: holds } = await db.request().query(`
      SELECT i.id, i.reserved, SUM(r.qty) held, COUNT(DISTINCT r.order_id) orders
      FROM dbo.reservations r JOIN dbo.ingredients i ON i.id=r.ingredient_id
      WHERE r.status='HELD' GROUP BY i.id,i.reserved`);
    assert.ok(holds.length && holds.every(row => row.held === row.reserved && row.orders === expected));
    if (scenario === "repeat") {
      // Keep exactly one cup's worth of a required ingredient for the last round.
      await db.request().input("id", holds[0].id).query("UPDATE dbo.ingredients SET on_hand=reserved WHERE id=@id");
    }
    for (const id of ids) await staff("orders/" + id + "/transition",
      { expected: "PENDING", target: "CANCELLED", reason: "Regression" });
    assert.equal((await db.request().query("SELECT id FROM dbo.ingredients WHERE reserved<>0")).recordset.length, 0);
    console.log("PASS", scenario, results.map(r => r.status), "orders", ids.size, "including cleanup (ms)", Date.now() - start);
  }
}

async function checkLists() {
  await db.request().query(`
    INSERT dbo.categories(name) SELECT TOP(210) CONCAT('Group ',object_id) FROM sys.all_objects;
    INSERT dbo.products(category_id,name,base_price)
      SELECT TOP(210) c.id,CONCAT('Drink ',o.object_id),20000
      FROM (SELECT TOP(1) id FROM dbo.categories) c CROSS JOIN sys.all_objects o;
    INSERT dbo.suppliers(code,name) SELECT TOP(310) CONCAT('S',object_id),N'Supplier' FROM sys.all_objects;
    INSERT dbo.ingredients(code,name,unit) SELECT TOP(430) CONCAT('I',object_id),N'Ingredient',N'g' FROM sys.all_objects;
    INSERT dbo.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,event_key,reason)
      SELECT TOP(350) i.id,N'ADJUSTMENT',1,1,CONVERT(varchar(36),NEWID()),N'Regression'
      FROM (SELECT TOP(1) id FROM dbo.ingredients) i CROSS JOIN sys.all_objects;
  `);
  for (const [section, table, index, field] of [
    ["categories", "categories", 0, "name"], ["menu", "products", 5, "id"],
    ["inventory", "ingredients", 0, "code"], ["inventory-report-ui", "ingredients", 0, "code"],
    ["suppliers", "suppliers", 0, "code"], ["movements", "stock_movements", 11, "id"],
  ]) {
    const { recordset } = await db.request().query("SELECT " + field + " reference FROM dbo." + table);
    const { columns, values } = await staff("records/" + section);
    assert.ok(values.every(row => row.length === columns.length));
    assert.deepEqual(values.map(row => row[index].toLowerCase()).sort(),
      recordset.map(row => row.reference.toLowerCase()).sort(), section);
    console.log("PASS", section, values.length);
  }
}

const seed = await readFile("sqlserver/install.sql", "utf8");
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
sqlcmd("master", ["-Q", "CREATE DATABASE [" + database + "]"]);
try {
  sqlcmd(database, [], seed.replaceAll("BienCaPhe", database));
  sqlcmd(database, ["-i", "sqlserver/install-payos.sql"]);
  sqlcmd(database, ["-v", "TargetDatabase=" + database, "-i", "sqlserver/localize-schema.sql"]);
  db = await new sql.ConnectionPool({ server: "localhost", connectionString }).connect();
  assert.equal((await db.request().query("SELECT DB_NAME() db")).recordset[0].db, database);
  execFileSync(process.execPath, ["sqlserver/create-staff.mjs", email], {
    windowsHide: true, env: { ...env, HIEN_SQL_STAFF_PASSWORD: password }, stdio: "pipe",
  });
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  origin = "http://127.0.0.1:" + port;
  server = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", String(port)],
    { windowsHide: true, env, stdio: ["ignore", "ignore", "inherit"] });
  for (let n = 0; n < 40; n++) {
    if (server.exitCode !== null) throw new Error("Test server exited");
    if (await fetch(origin + "/api/menu").then(r => r.ok, () => false)) break;
    await delay(300);
  }
  token = (await staff("login", { email, password })).token;
  await checkOrders();
  await checkLists();
} finally {
  if (server && server.exitCode === null) server.kill();
  await db?.close();
  sqlcmd("master", ["-Q", "ALTER DATABASE [" + database + "] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [" + database + "]"]);
}
