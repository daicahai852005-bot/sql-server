
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import sql from "mssql/msnodesqlv8.js";

const origin = process.env.HIEN_TEST_LAN_URL ?? "http://192.168.0.101:3100";
const staffOrigin = process.env.HIEN_TEST_STAFF_URL ?? "http://127.0.0.1:3100";
const email = "verify-" + randomBytes(5).toString("hex") + "@hiencoffee.test";
const password = randomBytes(20).toString("base64url");
const connectionString = process.env.HIEN_SQL_CONNECTION ??
  "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=HienCoffeeSqlServer;Trusted_Connection=yes;TrustServerCertificate=yes";
const db = await new sql.ConnectionPool({ server: "localhost", connectionString }).connect();
let bearer;
let cookie;
async function api(path, { json, staff = false, status = 200, cookies = cookie, auth = true } = {}) {
  const base = staff ? staffOrigin : origin;
  const headers = staff ? (auth && bearer ? { Authorization: "Bearer " + bearer } : {}) : (cookies ? { Cookie: cookies } : {});
  if (json) {
    headers["Content-Type"] = "application/json";
    headers.Origin = base;
  }
  const response = await fetch(base + path, { method: json ? "POST" : "GET", headers, body: json ? JSON.stringify(json) : undefined });
  const result = await response.json();
  assert.equal(response.status, status, path + " HTTP " + response.status + " " + JSON.stringify(result));
  return result.data ?? result.error;
}
try {
  execFileSync(process.execPath, ["sqlserver/create-staff.mjs", email], {
    env: { ...process.env, HIEN_SQL_STAFF_PASSWORD: password }, stdio: "pipe",
  });
  await api("/api/staff-sql/tables", { staff: true, auth: false, status: 401 });
  const user = await api("/api/staff-sql/login", { staff: true, json: { email, password } });
  bearer = user.token;
  assert.equal(user.role, "ADMIN");
  const tables = await api("/api/staff-sql/tables", { staff: true });
  assert.ok(tables.length >= 10);
  const table = tables.find((table) => /^B\d{2}$/.test(table.code) && table.sessionStatus === "closed");
  assert.ok(table, "The isolated demonstration needs a closed table");
  const qr = await api("/api/staff-sql/tables/" + table.id + "/session", { staff: true, json: { expected: null, intent: "open" } });
  const target = new URL(qr.url);
  assert.equal(target.pathname, "/api/menu/session");
  if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) assert.equal(target.origin, origin);
  const landing = await fetch(origin + target.pathname + target.search, { redirect: "manual" });
  assert.equal(landing.status, 303);
  assert.equal(landing.headers.get("location"), "/menu");
  cookie = landing.headers.get("set-cookie").split(";")[0];
  assert.ok(cookie.includes("hien-table="));
  const menuPage = await fetch(origin + "/menu", { headers: { Cookie: cookie } });
  assert.equal(menuPage.status, 200);
  assert.match(await menuPage.text(), /Cà phê sữa/i);
  const session = await api("/api/cart/session");
  assert.equal(session.code, table.code);
  const menu = await api("/api/menu");
  const dish = menu.products.find((p) => p.available && p.recipes.some((r) => r.variantId === null));
  assert.ok(dish, "Active sample product has a recipe");
  const cart = {
    sessionId: session.id, key: randomUUID(), quote: null,
    items: [{ productId: dish.id, variantId: null, quantity: 1, toppings: [], sugar: "DEFAULT", ice: "DEFAULT", note: "SQL Server verification" }],
  };
  const quote = await api("/api/orders", { json: cart });
  assert.equal(quote.kind, "quote");
  cart.quote = quote.quote.id;
  const [sale, repeated] = await Promise.all([api("/api/orders", { json: cart }), api("/api/orders", { json: cart })]);
  assert.equal(sale.kind, "order");
  assert.equal(sale.order.id, repeated.order.id);
  assert.equal(sale.order.total, dish.price);
  assert.equal(sale.order.status, "PENDING");
  const id = sale.order.id;
  await api("/api/orders/" + id, { cookies: "", status: 401 });
  const list = await api("/api/staff-sql/orders", { staff: true });
  assert.ok(list.some((row) => row.id === id && row.table === table.code));
  const amount = await db.request().input("id", id).query("SELECT COUNT(*) n FROM dbo.reservations WHERE order_id=@id AND status='HELD'");
  assert.ok(amount.recordset[0].n > 0);
  await api("/api/orders/" + id + "/payment", { json: { method: "CASH" } });
  const root = "/api/staff-sql/orders/" + id;
  assert.equal((await api("/api/orders/" + id)).status, "PENDING", "A cash request alone does not start preparation");
  await api(root + "/transition", { staff: true, json: { expected: "PENDING", target: "PREPARING", reason: "" }, status: 409 });
  const cash = { key: randomUUID(), confirmed: true };
  const firstCash = await api(root + "/cash", { staff: true, json: cash });
  const repeatedCash = await api(root + "/cash", { staff: true, json: cash });
  assert.equal(repeatedCash.id, firstCash.id);
  const preparing = await api("/api/orders/" + id);
  assert.equal(preparing.status, "PREPARING");
  assert.equal(preparing.paymentStatus, "PAID");
  assert.equal(preparing.invoice, null);
  assert.deepEqual(preparing.timeline.map(({ status }) => status), ["PENDING", "PREPARING"]);
  const preparation = await db.request().input("id", id).query(`
    SELECT
      (SELECT COUNT(*) FROM dbo.reservations WHERE order_id=@id AND status='CONSUMED') consumed,
      (SELECT COUNT(*) FROM dbo.stock_movements WHERE order_id=@id AND type='OUT') issued,
      (SELECT COUNT(*) FROM dbo.accounting_events WHERE order_id=@id AND kind='REVENUE') revenue,
      (SELECT COUNT(*) FROM dbo.payments WHERE order_id=@id AND kind='CHARGE' AND status='CONFIRMED') charges
  `);
  const beforeServing = preparation.recordset[0];
  assert.ok(beforeServing.issued > 0);
  assert.equal(beforeServing.consumed, beforeServing.issued);
  assert.equal(beforeServing.revenue, 0);
  assert.equal(beforeServing.charges, 1);
  await api(root + "/transition", { staff: true, json: { expected: "PREPARING", target: "READY", reason: "" }, status: 409 });
  for (const [expected, target] of [["PREPARING", "SERVED"], ["SERVED", "COMPLETED"]]) {
    const changed = await api(root + "/transition", { staff: true, json: { expected, target, reason: "" } });
    assert.equal(changed.status, target);
  }
  const completed = await api("/api/orders/" + id);
  assert.equal(completed.status, "COMPLETED");
  assert.equal(completed.invoice.total, dish.price);
  const refund = await api(root + "/refund", { staff: true, json: { key: randomUUID(), confirmed: true, reason: "SQL Server verification", amount: "1000", cancel: false } });
  assert.equal(refund.kind, "REFUND");
  const rows = await db.request().input("id", id).query("SELECT kind FROM dbo.accounting_events WHERE order_id=@id ORDER BY kind");
  assert.deepEqual(rows.recordset.map((event) => event.kind), ["COGS", "REVENUE"]);
  for (const key of ["dashboard", "categories", "menu", "options", "recipes", "inventory", "reconciliation", "suppliers", "purchases", "movements", "invoices", "vouchers", "expenses", "accounting"]) {
    const page = await api("/api/staff-sql/records/" + key, { staff: true });
    assert.ok(page.columns.length > 0, key);
    if (key !== "expenses") assert.ok(page.values.length > 0 && page.values[0].some((value) => value !== "—"), key);
  }
  await api("/api/staff-sql/tables/" + table.id + "/session", {
    staff: true, json: { expected: session.id, intent: "close" },
  });
  console.log("PASS QR menu, concurrent checkout retry, cash confirmation, automatic preparation, stock issue, direct serving, invoice, refunds and SQL reports.");
  console.log("Verified order " + completed.code + " at " + table.code + ".");
} finally {
  await db.request().input("email", email).query("UPDATE p SET active=0 FROM dbo.profiles p JOIN dbo.staff_credentials c ON c.id=p.id WHERE c.email=@email");
  await db.close();
}
