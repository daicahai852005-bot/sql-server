import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { migratedTestDatabase } from "./setup.mjs";

const ids = Object.fromEntries(
  ["admin", "manager", "staff", "cashier", "warehouse", "accountant", "inactive", "unprovisioned", "unconfirmed", "anonymous"].map(
    (name, index) => [name, `93000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`],
  ),
);
const accessDenied = { code: "42501" };
const fixtures = (file) => readFileSync(new URL(`../../supabase/${file}`, import.meta.url), "utf8");

test("Phase 3 PostgreSQL grants, role policies and administrator bootstrap", async (t) => {
  const db = await migratedTestDatabase();
  t.after(() => db.close());

  const rows = async (sql) => (await db.query(sql)).rows;
  const count = async (table) => Number((await rows(`select count(*) from public.${table}`))[0].count);
  // The operator may have filled in the local bootstrap file using Dashboard.
  const bootstrapSource = fixtures("bootstrap_first_admin.sql");
  const adminAssignment = /(^\s*admin_id constant uuid := )'[^']*'/m;
  assert.match(bootstrapSource, adminAssignment);
  const bootstrap = (id) => bootstrapSource.replace(adminAssignment, (_match, declaration) => `${declaration}'${id}'`);
  const as = async (name, run, claims = {}) => {
    await db.query("select set_config('request.jwt.claims', $1, false)", [
      JSON.stringify(name === "anon" ? {} : { sub: ids[name], ...claims }),
    ]);
    await db.exec(name === "anon" ? "set role anon" : "set role authenticated");
    try {
      await run();
    } finally {
      await db.exec("reset role; reset request.jwt.claims");
    }
  };

  for (const [name, id] of Object.entries(ids)) {
    await db.query(
      "insert into auth.users(id, email_confirmed_at, is_anonymous) values ($1, $2, $3)",
      [id, name === "unconfirmed" ? null : new Date(), name === "anonymous"],
    );
  }

  await t.test("bootstrap requires a confirmed, non-anonymous Auth identity and runs once", async () => {
    await assert.rejects(db.exec(bootstrap(ids.unconfirmed)), /confirmed email account/);
    await assert.rejects(db.exec(bootstrap(ids.anonymous)), /confirmed email account/);
    await db.exec(bootstrap(ids.admin));
    await assert.rejects(db.exec(bootstrap(ids.staff)), /ADMIN profile already exists/);
    assert.deepEqual(await rows("select role, active from profiles"), [{ role: "ADMIN", active: true }]);
  });

  await db.exec(fixtures("seed.sql"));
  for (const name of ["manager", "staff", "cashier", "warehouse", "accountant"]) {
    await db.query("insert into profiles (id, full_name, role, active) values ($1, $2, $3, true)",
      [ids[name], name, name.toUpperCase()]);
  }
  await db.query("insert into profiles (id, full_name, role) values ($1, 'Disabled', 'ADMIN')", [ids.inactive]);
  await db.exec(`
    insert into table_sessions(table_id, token_hash, expires_at)
    select id, 'test-hash', now() + interval '1 hour' from dining_tables where code = 'B01';
    insert into orders(code, actor_id, source, total, idempotency_key, request_hash)
    values
      ('OWN-CLOSED', '${ids.staff}', 'POS', 35000, 'one', 'hash-one'),
      ('PAID-CLOSED', '${ids.manager}', 'POS', 35000, 'two', 'hash-two'),
      ('OPEN', '${ids.manager}', 'POS', 35000, 'three', 'hash-three');
    insert into order_items(order_id, product_id, name_snapshot, unit_price, qty, line_total)
    select o.id, p.id, p.name, 35000, 1, 35000 from orders o cross join products p where p.active;
    update orders set status = 'COMPLETED', completed_at = now() where code <> 'OPEN';
    insert into payments(order_id, kind, method, status, amount, reference, confirmed_at)
    select id, 'CHARGE', 'CASH', 'CONFIRMED', 35000, 'paid', now() from orders where code = 'PAID-CLOSED';
    insert into invoices(code, order_id, subtotal, total)
    select 'INVOICE', id, 35000, 35000 from orders where code = 'PAID-CLOSED';
    insert into accounting_events(event_key, kind, amount, order_id)
    select 'revenue', 'REVENUE', 35000, id from orders where code = 'PAID-CLOSED';
    insert into purchase_receipts(code, supplier_id, status, total)
    select 'DRAFT', id, 'DRAFT', 0 from suppliers;
  `);

  await t.test("all public tables including the order feed have SELECT policies without client write or anon grants", async () => {
    const tables = await rows(`
      select oid from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity
    `);
    assert.equal(tables.length, 29);
    assert.equal((await rows("select * from pg_policies where schemaname = 'public' and cmd = 'SELECT'")).length, tables.length);
    assert.deepEqual(await rows(`
      select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
      and (has_any_column_privilege('anon', oid, 'SELECT,INSERT,UPDATE,REFERENCES')
        or has_table_privilege('anon', oid, 'DELETE,TRUNCATE,TRIGGER')
        or has_any_column_privilege('authenticated', oid, 'INSERT,UPDATE,REFERENCES')
        or has_table_privilege('authenticated', oid, 'DELETE,TRUNCATE,TRIGGER'))
    `), []);
  });

  await t.test("anonymous requests are denied directly by PostgreSQL", () => as("anon", async () => {
    await assert.rejects(rows("select name from products"), accessDenied);
    await assert.rejects(rows("select id from profiles"), accessDenied);
    await assert.rejects(rows("select coffee_private.active_employee_role()"), accessDenied);
  }));

  await t.test("inactive, missing, and anonymous Auth identities cannot read business data", async () => {
    for (const name of ["inactive", "unprovisioned"]) {
      await as(name, async () => {
        assert.equal(await count("profiles"), 0);
        assert.equal(await count("orders"), 0);
      });
    }
    await as("admin", async () => {
      assert.equal(await count("audit_logs"), 0);
      assert.equal(await count("profiles"), 0);
    }, { is_anonymous: true });
  });

  await t.test("ADMIN reads employee profiles and audit only, with no direct role or state mutation", () => as("admin", async () => {
    assert.equal(await count("profiles"), 7);
    assert.equal(await count("audit_logs"), 7);
    assert.equal(await count("payments"), 0);
    await assert.rejects(db.exec("update profiles set active = false"), accessDenied);
    await assert.rejects(db.exec("delete from audit_logs"), accessDenied);
  }));

  await t.test("MANAGER can read operations and reports, with protected token and request fields", () => as("manager", async () => {
    assert.equal(await count("orders"), 3);
    assert.equal(await count("products"), 4);
    assert.equal(await count("table_sessions"), 1);
    assert.equal(await count("accounting_events"), 1);
    assert.equal(await count("profiles"), 1);
    assert.equal(await count("stock_movements"), 0);
    await assert.rejects(rows("select token_hash from table_sessions"), accessDenied);
    await assert.rejects(rows("select idempotency_key, request_hash from orders"), accessDenied);
  }));

  await t.test("STAFF sees active catalog, open queue and own POS history without payment or profile writes", () => as("staff", async () => {
    assert.deepEqual(await rows("select code from orders order by code"), [{ code: "OPEN" }, { code: "OWN-CLOSED" }]);
    assert.equal(await count("order_items"), 2);
    assert.equal(await count("products"), 1);
    assert.equal(await count("profiles"), 1);
    assert.equal(await count("payments"), 0);
    assert.equal(await count("recipes"), 0);
    await assert.rejects(db.exec("update profiles set role = 'ADMIN'"), accessDenied);
    await assert.rejects(db.exec(`insert into profiles(id, full_name, role) values ('${ids.unprovisioned}', 'Fake', 'ADMIN')`), accessDenied);
    await assert.rejects(db.exec("update orders set status = 'ACCEPTED'"), accessDenied);
  }, { user_metadata: { role: "ADMIN" }, app_metadata: { role: "ADMIN" } }));

  await t.test("CASHIER reads payments and invoices while inventory and accounting stay restricted", () => as("cashier", async () => {
    assert.equal(await count("payments"), 1);
    assert.equal(await count("invoices"), 1);
    assert.equal(await count("orders"), 3);
    assert.equal(await count("ingredients"), 0);
    assert.equal(await count("accounting_events"), 0);
  }));

  await t.test("WAREHOUSE reads inventory, recipes and purchases", () => as("warehouse", async () => {
    assert.equal(await count("stock_movements"), 5);
    assert.equal(await count("purchase_receipts"), 2);
    assert.equal(await count("recipes"), 1);
    assert.equal(await count("orders"), 0);
    assert.equal(await count("payments"), 0);
  }));

  await t.test("ACCOUNTANT reads financial records with completed orders and posted purchases", () => as("accountant", async () => {
    assert.equal(await count("accounting_events"), 1);
    assert.equal(await count("invoices"), 1);
    assert.equal(await count("orders"), 2);
    assert.equal(await count("purchase_receipts"), 1);
    assert.equal(await count("purchase_items"), 5);
    assert.equal(await count("suppliers"), 0);
  }));

  await t.test("role changes and deactivation apply to the same JWT and create audit records", async () => {
    await db.query("update profiles set role = 'ACCOUNTANT' where id = $1", [ids.staff]);
    await as("staff", async () => {
      assert.equal(await count("accounting_events"), 1);
      assert.equal(await count("products"), 0);
    });
    await db.query("update profiles set active = false where id = $1", [ids.staff]);
    await as("staff", async () => {
      assert.equal(await count("profiles"), 0);
      assert.equal(await count("accounting_events"), 0);
    });
    const changes = await rows("select metadata from audit_logs where action = 'EMPLOYEE_ACCESS_CHANGED' order by created_at");
    assert.deepEqual(changes.map(({ metadata }) => metadata), [
      { old_role: "STAFF", old_active: true, role: "ACCOUNTANT", active: true },
      { old_role: "ACCOUNTANT", old_active: true, role: "ACCOUNTANT", active: false },
    ]);
  });
});
