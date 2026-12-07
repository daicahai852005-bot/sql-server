
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import sql from "mssql/msnodesqlv8.js";

const root = process.env.HIEN_TEST_STAFF_URL ?? "http://127.0.0.1:3100";
const tag = "V" + randomBytes(4).toString("hex").toUpperCase();
const email = tag.toLowerCase() + "@hiencoffee.test";
const password = randomBytes(20).toString("base64url");
const connectionString = process.env.HIEN_SQL_CONNECTION ??
  "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=BienCaPhe;Trusted_Connection=yes;TrustServerCertificate=yes";
const db = await new sql.ConnectionPool({ server: "localhost", connectionString }).connect();
let token;
async function api(path, json, expected = 200) {
  const headers = { ...(token ? { Authorization: "Bearer " + token } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
  const response = await fetch(root + "/api/staff-sql/" + path, { method: json ? "POST" : "GET", headers, body: json ? JSON.stringify(json) : undefined });
  const body = await response.json();
  assert.equal(response.status, expected, path + " " + JSON.stringify(body));
  return body.data ?? body.error;
}
const manage = (page, data, status) => api("manage/" + page, { requestKey: randomUUID(), ...data }, status);
try {
  execFileSync(process.execPath, ["sqlserver/create-staff.mjs", email], {
    env: { ...process.env, HIEN_SQL_STAFF_PASSWORD: password }, stdio: "pipe",
  });
  token = (await api("login", { email, password })).token;
  const category = "Danh mục thử " + tag, product = "Đồ uống thử " + tag, topping = "Topping thử " + tag;
  const ingredient = tag + "-NL", supplier = tag + "-NCC", receipt = tag + "-PN";
  await manage("categories", { previous: "", name: category, active: true });
  await manage("menu", { previous: "", previousCategory: "", category, name: product, price: "20000", description: "Mô tả thử", active: true, available: true });
  await manage("options", { kind: "size", previous: "", product, name: "XL", price: "5000", active: true });
  await manage("options", { kind: "topping", previous: "", product, name: topping, price: "3000", active: true });
  await manage("suppliers", { code: supplier, name: supplier, phone: "", address: "", active: true, editing: false });
  await manage("suppliers", { code: supplier, name: supplier + " cập nhật", phone: "00000", address: "", active: true, editing: true });
  await manage("inventory", { code: ingredient, name: ingredient, unit: "g", threshold: "10", active: true, editing: false });
  await manage("inventory", { code: ingredient, name: ingredient, unit: "g", threshold: "15", active: true, editing: true });
  await manage("purchase-draft", { code: receipt, supplier, lines: [{ ingredient, unit: "kg", quantity: "0,5", cost: "12000" }] });
  await manage("purchase-post", { code: receipt });
  await manage("purchase-post", { code: receipt }, 409);
  await manage("stock-count", { code: ingredient, quantity: "470", reason: "Kiểm kê thử" });
  for (const pair of [{ product, variant: "", topping: "" }, { product, variant: "XL", topping: "" }, { product: "", variant: "", topping }]) {
    await manage("recipes", { ...pair, lines: [{ ingredient, quantity: "1,5" }] });
  }
  await manage("recipes", { product, variant: "", topping: "", lines: [{ ingredient, quantity: "1,4" }] });
  const draftExpense = { requestKey: randomUUID(), category: tag, description: "Chi phí kiểm tra", amount: "10000" };
  await manage("expense", draftExpense);
  await manage("expense", draftExpense);
  await manage("expense", { ...draftExpense, amount: "11000" }, 409);
  const expense = (await api("records/expenses")).values.find((row) => row[1] === tag);
  assert.ok(expense);
  assert.equal((await api("records/expenses")).values.filter((row) => row[1] === tag).length, 1);
  await manage("disbursement", { type: "expense", source: expense[0], amount: "5000" });
  await manage("disbursement", { type: "supplier", source: receipt, amount: "6001" }, 409);
  await manage("disbursement", { type: "supplier", source: receipt, amount: "6000" });
  await manage("tables", { previous: "", code: tag, active: false });
  await manage("tables", { previous: tag, code: tag, active: true });
  const [stock] = (await db.request().input("ingredient", ingredient)
    .query("SELECT CONVERT(varchar(24),on_hand) quantity,CONVERT(varchar(24),avg_cost) cost FROM dbo.ingredients WHERE code=@ingredient")).recordset;
  assert.equal(Number(stock.quantity), 470);
  assert.equal(Number(stock.cost), 12);
  const result = await db.request().input("product", product).query([
    "SELECT COUNT(*) n,MAX(r.version) v FROM dbo.recipes r JOIN dbo.products p ON p.id=r.product_id",
    "WHERE p.name=@product AND r.variant_id IS NULL",
  ].join(" "));
  assert.equal(result.recordset[0].v, 2);
  assert.equal(result.recordset[0].n, 2);
  const finance = (await api("records/accounting")).values;
  assert.ok(finance.some((entry) => Number(entry[6]) >= 10000));
  console.log("PASS catalog, options, supplier, ingredient, count, recipe versions, purchase, expenses, disbursement and financial report.");
} finally {
  await db.request().input("email", email)
    .query("UPDATE p SET active=0 FROM dbo.profiles p JOIN dbo.staff_credentials c ON c.id=p.id WHERE c.email=@email");
  await db.close();
}
