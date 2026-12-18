
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import sql from "mssql/msnodesqlv8.js";

const root = (process.env.HIEN_TEST_STAFF_URL ?? "http://127.0.0.1:3100") + "/api/staff-sql/";
const tag = randomBytes(6).toString("hex");
const adminEmail = "workspace-" + tag + "@hiencoffee.test";
const employeeEmail = "account-test-" + tag + "@hiencoffee.test";
const renamedEmail = "account-edited-" + tag + "@hiencoffee.test";
const newPassword = () => randomBytes(24).toString("base64url");
const administratorPassword = newPassword();
const employeePassword = newPassword();
const updatedPassword = newPassword();
const connectionString = process.env.HIEN_SQL_CONNECTION ??
  "Driver={ODBC Driver 17 for SQL Server};Server=lpc:localhost;Database=BienCaPhe;Trusted_Connection=yes;TrustServerCertificate=yes";

const db = await new sql.ConnectionPool({ server: "localhost", database: "BienCaPhe", connectionString, options: { useUTC: true } }).connect();
const owned = new Set();

async function request(path, { token, body, status = 200, code } = {}) {
  const headers = { ...(token ? { Authorization: "Bearer " + token } : {}), ...(body ? { "Content-Type": "application/json" } : {}) };
  const response = await fetch(root + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json();
  assert.equal(response.status, status, path + " " + (result.error?.code ?? ""));
  if (code) assert.equal(result.error?.code, code);
  return result.data;
}
const login = (email, password, status = 200) => request("login", { body: { email, password }, status });

try {
  execFileSync(process.execPath, ["sqlserver/create-staff.mjs", adminEmail], {
    env: { ...process.env, HIEN_SQL_STAFF_PASSWORD: administratorPassword }, stdio: "pipe",
  });
  const key = await db.request().input("email", adminEmail).query("SELECT CONVERT(varchar(36),id) id FROM dbo.staff_credentials WHERE email=@email");
  const adminId = key.recordset[0].id.toLowerCase();
  owned.add(adminId);

  await request("accounts", { status: 401, code: "UNAUTHENTICATED" });
  const admin = await login(adminEmail, administratorPassword);
  const token = admin.token;
  assert(admin.sections.includes("accounts"));
  const directory = () => request("accounts", { token });
  const account = async (id) => (await directory()).find((item) => item.id === id);
  const change = (id, action, body, status = 200, code) => request("accounts/" + id + "/" + action, { token, body, status, code });
  const original = await account(adminId);
  assert.equal(original.source, "Script tạo tài khoản");
  assert.equal(original.current, true);

  const requestKey = randomUUID();
  const create = { name: "Xác minh tài khoản", email: employeeEmail, role: "STAFF", password: employeePassword, requestKey };
  const result = await request("accounts", { token, body: create });
  const id = result.id;
  owned.add(id);
  assert.equal((await request("accounts", { token, body: create })).id, id);
  await request("accounts", { token, body: { ...create, requestKey: randomUUID() }, status: 409, code: "ACCOUNT_EMAIL_IN_USE" });
  await request("accounts", { token, body: { ...create, requestKey: randomUUID(), password: "short" }, status: 409, code: "ACCOUNT_PASSWORD_LENGTH" });

  const employee = await login(employeeEmail, employeePassword);
  assert.equal(employee.role, "STAFF");
  assert.deepEqual(await request("session", { token: employee.token }), { active: true });
  assert(employee.sections.includes("orders"));
  assert(!employee.sections.includes("accounts") && !employee.sections.includes("records/accounting"));
  await request("accounts", { token: employee.token, status: 403, code: "FORBIDDEN" });
  await request("accounts", { token: employee.token, body: create, status: 403, code: "FORBIDDEN" });
  await request("records/accounting", { token: employee.token, status: 403, code: "FORBIDDEN" });

  const staff = await account(id);
  assert(staff.source.startsWith("WinForms"));
  assert(!("password" in staff) && !("passwordHash" in staff) && !("salt" in staff));
  const update = { name: "Xác minh thu ngân", email: renamedEmail, role: "CASHIER", revision: staff.revision };
  const edit = { ...update, requestKey: randomUUID() };
  const edits = await Promise.all([change(id, "update", edit), change(id, "update", edit)]);
  assert.equal(edits[0].id, edits[1].id);
  await change(id, "update", { ...update, requestKey: randomUUID() }, 409, "ACCOUNT_CHANGED");
  await request("orders", { token: employee.token, status: 401 });
  await request("session", { token: employee.token, status: 401 });
  await login(employeeEmail, employeePassword, 401);
  const cashier = await login(renamedEmail, employeePassword);
  assert.equal(cashier.role, "CASHIER");
  assert(cashier.sections.includes("records/invoices") && !cashier.sections.includes("records/recipes"));

  const password = { password: updatedPassword, revision: (await account(id)).revision, requestKey: randomUUID() };
  await change(id, "password", password);
  await change(id, "password", password);
  await request("orders", { token: cashier.token, status: 401 });
  await login(renamedEmail, employeePassword, 401);
  const reset = await login(renamedEmail, updatedPassword);
  await change(id, "active", { active: false, revision: (await account(id)).revision, requestKey: randomUUID() });
  assert.equal((await account(id)).active, false);
  await request("orders", { token: reset.token, status: 401 });
  await login(renamedEmail, updatedPassword, 401);
  await change(id, "active", { active: true, revision: (await account(id)).revision, requestKey: randomUUID() });
  const reopened = await login(renamedEmail, updatedPassword);
  await request("orders", { token: reset.token, status: 401 });
  await request("logout", { token: reopened.token, body: {} });
  await request("orders", { token: reopened.token, status: 401 });
  await request("session", { token: reopened.token, status: 401 });
  await change(adminId, "active", { active: false, revision: original.revision, requestKey: randomUUID() }, 409, "ACCOUNT_SELF_RESTRICTED");
  await change(adminId, "update", { name: original.name, email: original.email, role: "STAFF", revision: original.revision,
    requestKey: randomUUID() }, 409, "ACCOUNT_ADMIN_PROTECTED");

  const events = await db.request().input("id", id).query(`
    SELECT action,metadata FROM dbo.audit_logs WHERE entity_id=@id AND entity=N'staff_accounts'`);
  assert.equal(events.recordset.length, 5);
  assert(!JSON.stringify(events.recordset).includes(employeePassword));
  assert(!JSON.stringify(events.recordset).includes(updatedPassword));
  await change(adminId, "update", {
    name: "Tên thử sửa", email: "account-admin-edited-" + tag + "@hiencoffee.test", role: "ADMIN",
    revision: original.revision, requestKey: randomUUID(),
  }, 409, "ACCOUNT_ADMIN_PROTECTED");
  await change(adminId, "password", {
    password: newPassword(), revision: original.revision, requestKey: randomUUID(),
  }, 409, "ACCOUNT_ADMIN_PROTECTED");
  assert.deepEqual(await account(adminId), original);
  const selfAdmin = await login(adminEmail, administratorPassword);
  await request("logout", { token: selfAdmin.token, body: {} });

  const current = await account(id);
  await change(id, "update", {
    name: current.name, email: current.email, role: "ADMIN", revision: current.revision, requestKey: randomUUID(),
  });
  const otherAdmin = await account(id);
  assert.equal(otherAdmin.role, "ADMIN");
  await change(id, "update", {
    name: "Tên thử sửa", email: otherAdmin.email, role: "ADMIN", revision: otherAdmin.revision, requestKey: randomUUID(),
  }, 409, "ACCOUNT_ADMIN_PROTECTED");
  await change(id, "password", {
    password: newPassword(), revision: otherAdmin.revision, requestKey: randomUUID(),
  }, 409, "ACCOUNT_ADMIN_PROTECTED");
  assert.deepEqual(await account(id), otherAdmin);
  await change(id, "active", { active: false, revision: otherAdmin.revision, requestKey: randomUUID() });
  assert.equal((await account(id)).active, false);
  await request("logout", { token, body: {} });
  await request("accounts", { token, status: 401 });
  console.log("PASS staff account operations, admin profile protection, login, logout, roles, revision, replay and audit");
} finally {
  try {
    for (const id of [...owned].reverse()) {
      await db.request().input("id", id).query(`
        SET XACT_ABORT ON; BEGIN TRANSACTION;
        DELETE dbo.audit_logs WHERE entity=N'staff_accounts' AND entity_id=@id;
        DELETE dbo.staff_sessions WHERE staff_id=@id;
        DELETE dbo.staff_credentials WHERE id=@id;
        DELETE dbo.profiles WHERE id=@id;
        COMMIT TRANSACTION;`);
    }
  } finally {
    await db.close();
  }
}
