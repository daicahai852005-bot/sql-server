
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const { migratedTestDatabase } = await import(pathToFileURL(path.join(root, "tests/db/setup.mjs")).href);
const output = path.resolve(process.argv[2] ?? "sqlserver/install.sql");
const database = "HienCoffeeSqlServer";
const db = await migratedTestDatabase();
const ident = (name) => "[" + name.replaceAll("]", "]]") + "]";
const text = (value) => "N'" + value.replaceAll("'", "''") + "'";
const qualified = (table) => "dbo." + ident(table);
const col = (name) => ident(name);
const columnList = (columns) => columns.map(col).join(", ");
const schema = ["public", "coffee_private"];
const checks = {
  profiles: ["role IN ('ADMIN','MANAGER','STAFF','CASHIER','WAREHOUSE','ACCOUNTANT')"],
  products: ["base_price >= 0"], product_variants: ["price_delta >= 0"], toppings: ["price >= 0"],
  ingredients: ["on_hand >= reserved AND reserved >= 0 AND avg_cost >= 0 AND reorder_level >= 0"],
  recipes: ["version > 0"], recipe_items: ["quantity > 0"], topping_recipe_items: ["quantity > 0"],
  recipe_customizations: ["kind IN ('sugar','ice')", "quantity >= 0 AND (choice <> 'NONE' OR quantity = 0)"],
  table_sessions: ["expires_at > created_at", "LEN(token_hash) = 64"],
  orders: [
    "source IN ('QR','POS') AND status IN ('PENDING','ACCEPTED','PREPARING','READY','SERVED','COMPLETED','CANCELLED') AND total >= 0",
    "(source='QR' AND session_id IS NOT NULL AND table_id IS NOT NULL AND actor_id IS NULL) OR (source='POS' AND actor_id IS NOT NULL AND session_id IS NULL)",
    "(status='COMPLETED' AND completed_at IS NOT NULL) OR (status<>'COMPLETED' AND completed_at IS NULL)",
  ],
  order_items: ["qty > 0 AND unit_price >= 0 AND line_total >= unit_price * qty"],
  order_item_toppings: ["qty > 0 AND price_snapshot >= 0"],
  order_recipe_snapshots: ["quantity > 0 AND recipe_version > 0"],
  reservations: ["qty > 0 AND status IN ('HELD','RELEASED','CONSUMED')"],
  payments: ["amount > 0"], cash_vouchers: ["amount > 0"],
  expenses: ["amount > 0"], purchase_items: ["qty > 0 AND unit_cost >= 0"],
};
const computed = {
  "payments.simulated": "CONVERT(bit, CASE WHEN method IN ('DEMO_QR','DEMO_TRANSFER') THEN 1 ELSE 0 END)",
  "purchase_items.line_total": "CONVERT(bigint, ROUND(qty * unit_cost, 0))",
  "stock_movements.value": "CONVERT(bigint, ROUND(ABS(qty_signed) * unit_cost_snapshot, 0))",
};
const dataType = {
  uuid: "uniqueidentifier", bool: "bit", int8: "bigint", int4: "int", timestamptz: "datetimeoffset(6)", jsonb: "nvarchar(max)",
};

function definition(table, column, indexed) {
  const name = col(column.column_name);
  if (column.is_generated === "ALWAYS") {
    const expression = computed[table + "." + column.column_name];
    if (!expression) throw new Error("Unknown computed column " + table + "." + name);
    return name + " AS (" + expression + ") PERSISTED";
  }
  const raw = column.column_default;
  const defaultValue = raw === "gen_random_uuid()" ? "NEWID()" : raw === "now()" ?
    "TODATETIMEOFFSET(SYSUTCDATETIME(), '+00:00')" : raw === "true" ? "1" : raw === "false" ? "0" :
    raw === "0" || raw === null ? raw : /^'[A-Z{}]+'::(?:text|jsonb)$/.test(raw) ? "N" + raw.split("::")[0] : undefined;
  if (defaultValue === undefined) throw new Error("Unknown default " + raw);
  const type = column.udt_name === "numeric" ? "decimal(" + column.numeric_precision + "," + column.numeric_scale + ")" :
    column.udt_name === "text" ? (indexed.has(column.column_name) ? "nvarchar(160)" : "nvarchar(max)") :
    dataType[column.udt_name];
  if (!type) throw new Error("Unknown type " + column.udt_name);
  return name + " " + type + (column.is_nullable === "NO" ? " NOT NULL" : " NULL") +
    (defaultValue !== null ? " DEFAULT (" + defaultValue + ")" : "");
}

const get = async (sql, params = []) => (await db.query(sql, params)).rows;
let tableCount = 0;
let rowCount = 0;
const statements = [
  "-- SQL Server copy generated from the committed migrations and academic seed data.",
  "-- Run with sqlcmd -b or enable SQLCMD Mode in SSMS. Requires a new database.",
  "USE [master];\nIF DB_ID(N'" + database + "') IS NULL EXEC(N'CREATE DATABASE " + ident(database) + "');\nGO",
  "USE " + ident(database) + ";\nGO",
  "IF EXISTS (SELECT 1 FROM sys.tables WHERE is_ms_shipped = 0) THROW 50001, 'The copy database must be empty.', 1;\nGO",
  "SET XACT_ABORT ON;\nSET QUOTED_IDENTIFIER ON;\nSET ANSI_NULLS ON;\nSET ANSI_PADDING ON;\nSET ANSI_WARNINGS ON;\nSET CONCAT_NULL_YIELDS_NULL ON;\nSET ARITHABORT ON;\nSET NUMERIC_ROUNDABORT OFF;\nBEGIN TRANSACTION;\nBEGIN TRY",
];
const indexes = [];
const foreign = [];
const inserts = [];
try {
  for (const name of ["seed.sql", "seed_phase61_customization.sql", "stock_phase61_customization.sql", "backfill_phase5_menu_images.sql"]) {
    await db.exec(await readFile(path.join(root, "supabase", name), "utf8"));
  }
  const tables = await get(
    "select table_schema,table_name from information_schema.tables where table_schema=any($1) and table_type='BASE TABLE' order by table_schema,table_name", [schema]);
  for (const { table_name: table, table_schema: namespace } of tables) {
    tableCount++;
    const cells = await get(
      "select * from information_schema.columns where table_name=$1 and table_schema=$2 order by ordinal_position",
      [table, namespace]);
    const rules = await get(
      "select p.conname,p.contype,pg_get_constraintdef(p.oid,true) as definition," +
      " array(select a.attname from unnest(p.conkey) with ordinality k(attnum,n) join pg_attribute a on a.attrelid=c.oid and a.attnum=k.attnum order by k.n) as keys" +
      " from pg_constraint p join pg_class c on c.oid=p.conrelid join pg_namespace n on n.oid=c.relnamespace" +
      " where c.relname=$1 and n.nspname=$2 and p.contype in ('p','u','f') order by p.conname", [table, namespace]);
    const indexed = new Set(rules.filter((rule) => rule.contype !== "f").flatMap((rule) => rule.keys));
    if (table === "orders") indexed.add("idempotency_key");
    if (table === "accounting_events") indexed.add("kind");
    if (table === "payments") indexed.add("operation");
    for (const key of ["status", "source", "kind", "type", "direction", "category", "method", "role", "token_hash"]) indexed.add(key);
    const columns = cells.map((column) => definition(table, column, indexed));
    for (const { conname, contype, definition: rule, keys } of rules) {
      if (contype === "f") {
        const target = /REFERENCES (?:(\w+)\.)?(\w+)\(([^)]*)\)/i.exec(rule);
        if (!target) throw new Error("Unsupported foreign key " + rule);
        if (target[1] === "auth") continue;
        foreign.push("ALTER TABLE " + qualified(table) + " WITH CHECK ADD CONSTRAINT " + ident(conname) +
          " FOREIGN KEY (" + columnList(keys) + ") REFERENCES " + qualified(target[2]) +
          " (" + columnList(target[3].split(",").map((value) => value.trim())) + ");");
      } else if (contype === "u" && cells.some((cell) => keys.includes(cell.column_name) &&
        cell.is_nullable === "YES") && !rule.includes("NULLS NOT DISTINCT")) {
        indexes.push("CREATE UNIQUE INDEX " + ident(conname) + " ON " + qualified(table) + " (" + columnList(keys) + ") WHERE " +
          keys.filter((key) => cells.some((cell) => cell.column_name === key && cell.is_nullable === "YES"))
            .map((key) => col(key) + " IS NOT NULL").join(" AND ") + ";");
      } else {
        columns.push("CONSTRAINT " + ident(conname) + " " + (contype === "p" ? "PRIMARY KEY" : "UNIQUE") + " (" + columnList(keys) + ")");
      }
    }
    for (const check of checks[table] ?? []) columns.push("CHECK (" + check + ")");
    statements.push("CREATE TABLE " + qualified(table) + " (\n    " + columns.join(",\n    ") + "\n);");
    const fields = cells.filter((cell) => cell.is_generated !== "ALWAYS");
    const names = fields.map((field) => col(field.column_name));
    const quotePostgres = (name) => '"' + name.replaceAll('"','""') + '"';
    const fixtures = await get("select " + fields.map((field) =>
      quotePostgres(field.column_name) + "::text as " + quotePostgres(field.column_name)).join(", ") +
      " from " + quotePostgres(namespace) + "." + quotePostgres(table));
    for (const row of fixtures) {
      const values = fields.map((field) => {
        const value = row[field.column_name];
        if (value === null) return "NULL";
        if (field.udt_name === "bool") return value === "true" ? "1" : "0";
        if (field.udt_name === "timestamptz") {
          return "CONVERT(datetimeoffset(6), " + text(value.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")) + ", 127)";
        }
        return text(value);
      });
      inserts.push("INSERT " + qualified(table) + " (" + names.join(", ") + ") VALUES (" + values.join(", ") + ");");
      rowCount++;
    }
  }
  statements.push(...inserts, ...foreign, ...indexes,
    "CREATE UNIQUE INDEX one_open_session_per_table ON dbo.table_sessions(table_id) WHERE closed_at IS NULL;",
    "CREATE UNIQUE INDEX active_recipe ON dbo.recipes(product_id,variant_id) WHERE active=1;",
    "CREATE UNIQUE INDEX orders_qr_key ON dbo.orders(session_id,idempotency_key) WHERE source=N'QR';",
    "CREATE UNIQUE INDEX orders_pos_key ON dbo.orders(actor_id,idempotency_key) WHERE source=N'POS';",
    "CREATE INDEX orders_expiry ON dbo.orders(status,reservation_expires_at);",
    "CREATE UNIQUE INDEX once_order_accounting_kind ON dbo.accounting_events(order_id,kind) WHERE order_id IS NOT NULL;",
    "CREATE UNIQUE INDEX once_adjustment_accounting ON dbo.accounting_events(adjustment_id) WHERE adjustment_id IS NOT NULL;",
    "CREATE UNIQUE INDEX once_expense_accounting ON dbo.accounting_events(expense_id) WHERE expense_id IS NOT NULL;",
    "CREATE UNIQUE INDEX payment_operation_key ON dbo.payments(order_id,idempotency_key) WHERE idempotency_key IS NOT NULL;",
    "CREATE TABLE dbo.staff_credentials (id uniqueidentifier PRIMARY KEY REFERENCES dbo.profiles(id), email nvarchar(254) NOT NULL UNIQUE, salt char(32) NOT NULL, password_hash char(128) NOT NULL);",
    "CREATE TABLE dbo.staff_sessions (token_hash char(64) PRIMARY KEY, staff_id uniqueidentifier NOT NULL REFERENCES dbo.profiles(id), expires_at datetimeoffset(6) NOT NULL);",
    "COMMIT TRANSACTION;\nEND TRY\nBEGIN CATCH\n    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;\n    THROW;\nEND CATCH;\nGO");
  await writeFile(output, statements.join("\n\n") + "\n", "utf8");
  console.log("Generated " + tableCount + " application tables and " + rowCount + " seed rows.");
} finally {
  await db.close();
}
