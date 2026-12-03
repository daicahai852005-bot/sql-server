
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium, devices } from "@playwright/test";
import sql from "mssql/msnodesqlv8.js";

const windowsApi = "http://127.0.0.1:3100/api/staff-sql/";
const email = "mobile-" + randomBytes(5).toString("hex") + "@hiencoffee.test";
const password = randomBytes(20).toString("base64url");
let auth;
let browser;
const connectionString = process.env.HIEN_SQL_CONNECTION ??
  "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=HienCoffeeSqlServer;Trusted_Connection=yes;TrustServerCertificate=yes";
const db = await new sql.ConnectionPool({ server: "localhost", connectionString }).connect();
async function staff(path, body) {
  const headers = { ...(auth ? { Authorization: "Bearer " + auth } : {}), ...(body ? { "Content-Type": "application/json" } : {}) };
  const response = await fetch(windowsApi + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
  assert.ok(response.ok, path + " HTTP " + response.status);
  return (await response.json()).data;
}
try {
  execFileSync(process.execPath, ["sqlserver/create-staff.mjs", email], {
    env: { ...process.env, HIEN_SQL_STAFF_PASSWORD: password }, stdio: "pipe",
  });
  auth = (await staff("login", { email, password })).token;
  const tables = await staff("tables");
  const table = tables.find((entry) => /^B\d{2}$/.test(entry.code) && entry.sessionStatus === "closed");
  assert.ok(table);
  const qr = await staff("tables/" + table.id + "/session", { expected: null, intent: "open" });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage(devices["iPhone 13"]);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(qr.url);
  const coffee = page.getByRole("article").filter({ hasText: "Cà phê sữa" }).filter({ visible: true });
  await coffee.tap({ position: { x: 20, y: 20 } });
  const detail = page.getByRole("dialog", { name: "Cà phê sữa" });
  await detail.getByLabel("Ghi chú").fill("Thử trên trình duyệt điện thoại");
  await detail.getByRole("button", { name: /Thêm vào giỏ/ }).tap();
  await page.getByRole("link", { name: "Xem giỏ hàng" }).tap();
  await page.getByRole("link", { name: "Kiểm tra đơn" }).tap();
  await page.getByRole("button", { name: "Kiểm tra giá và tồn kho" }).tap();
  await page.getByRole("button", { name: "Xác nhận đặt món" }).tap();
  await page.getByRole("heading", { name: /^Đơn H-/ }).waitFor({ state: "visible" });
  const id = new URL(page.url()).searchParams.get("id");
  assert.ok(id);
  const orders = await staff("orders");
  assert.ok(orders.some((order) => order.id === id && order.table === table.code));
  const order = await staff("orders/" + id);
  assert.match(order.lines[0].note, /trình duyệt điện thoại/);
  await staff("orders/" + id + "/transition", { expected: "PENDING", target: "CANCELLED", reason: "Kết thúc bài kiểm tra giao diện" });
  const current = (await staff("tables")).find((entry) => entry.id === table.id);
  await staff("tables/" + table.id + "/session", { expected: current.sessionId, intent: "close" });
  assert.deepEqual(errors, []);
  console.log("PASS Chrome with mobile viewport: QR on LAN → menu → cart → checkout → order visible in staff API.");
} finally {
  await browser?.close();
  await db.request().input("email", email)
    .query("UPDATE p SET active=0 FROM dbo.profiles p JOIN dbo.staff_credentials c ON c.id=p.id WHERE c.email=@email");
  await db.close();
}
