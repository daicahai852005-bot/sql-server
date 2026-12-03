import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import type { migratedTestDatabase } from "../db/setup.mjs";

export const fixturePassword = "Phase3-fixture-password";
const fixtureServiceKey = "phase6-fixture-secret-key";

const employees = [
  { email: "admin@example.test", fullName: "Admin Fixture", role: "ADMIN", active: true },
  { email: "manager@example.test", fullName: "Manager Fixture", role: "MANAGER", active: true },
  { email: "staff@example.test", fullName: "Staff Fixture", role: "STAFF", active: true },
  { email: "cashier@example.test", fullName: "Cashier Fixture", role: "CASHIER", active: true },
  { email: "warehouse@example.test", fullName: "Warehouse Fixture", role: "WAREHOUSE", active: true },
  { email: "accountant@example.test", fullName: "Accountant Fixture", role: "ACCOUNTANT", active: true },
  { email: "inactive@example.test", fullName: "Inactive Fixture", role: "ADMIN", active: false },
  { email: "unprovisioned@example.test", fullName: "Unprovisioned Fixture", role: null, active: false },
];

const catalogFunctions = new Map([
  ["phase5_admin_menu", []],
  ["phase5_admin_tables", []],
  ["phase5_public_menu", []],
  ["phase5_resolve_session", ["p_hash"]],
  ["phase5_save_menu", ["p_kind", "p_id", "p_row"]],
  ["phase5_save_table", ["p_id", "p_code", "p_active"]],
  ["phase5_table_session", ["p_table_id", "p_action", "p_expected", "p_hash"]],
  ["phase6_menu_choices", []],
  ["phase6_session", ["p_hash"]],
  ["phase6_checkout", ["p_hash", "p_session_id", "p_key", "p_items", "p_quote"]],
  ["phase6_track_order", ["p_hash", "p_order"]],
  ["phase6_release_expired", ["p_limit"]],
  ["phase7_orders", ["p_code", "p_table", "p_status", "p_payment", "p_day", "p_oldest", "p_history", "p_page"]],
  ["phase7_order_detail", ["p_order"]],
  ["phase7_transition", ["p_order", "p_expected", "p_target", "p_reason"]],
  ["phase8_customer_payment", ["p_hash", "p_order", "p_key", "p_action"]],
  ["phase8_confirm_cash", ["p_order", "p_key"]],
  ["phase8_refund", ["p_order", "p_charge", "p_key", "p_amount", "p_expected_remaining", "p_reason", "p_cancel"]],
  ["phase9_inventory_read", ["p_section", "p_id", "p_page", "p_ingredient"]],
  ["phase9_inventory_write", ["p_action", "p_row"]],
  ["phase10_accounting_read", ["p_section", "p_from", "p_to", "p_mode", "p_page", "p_id"]],
  ["phase10_record_expense", ["p_key", "p_category", "p_amount", "p_day", "p_description"]],
  ["phase10_pay_document", ["p_key", "p_kind", "p_code", "p_amount"]],
]);

function readJson(request: IncomingMessage): Promise<Record<string, string>> {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => { body += chunk; });
    request.on("end", () => {
      try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
    });
    request.on("error", reject);
  });
}

function json(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
}

// Supabase Auth is simulated. Catalog requests run against the migrated PostgreSQL fixture.
export function createAuthFixture({ catalog = false, ordering = false } = {}) {
  const accounts = employees.map((employee) => ({ ...employee, id: randomUUID() }));
  const tokens = new Map<string, { userId: string; refreshToken: string }>();
  const recentlyRotated = new Map<string, { until: number; session: ReturnType<typeof issueSession> }>();
  const stats = { passwordAttempts: 0, refreshes: 0, logouts: 0 };
  const images = new Map<string, Buffer>();
  let profileReadGate: Promise<void> | undefined;
  let sessionRpcAvailable = true;
  let uncommittedRefundOrderId: string | undefined;
  let db: Awaited<ReturnType<typeof migratedTestDatabase>> | undefined;

  function authUser(account: (typeof accounts)[number]) {
    return {
      id: account.id, aud: "authenticated", role: "authenticated", email: account.email,
      email_confirmed_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z",
      app_metadata: {}, user_metadata: { role: "ADMIN" }, is_anonymous: false,
    };
  }

  function issueSession(response: ServerResponse, account: (typeof accounts)[number]) {
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const payload = Buffer.from(JSON.stringify({
      sub: account.id, exp: expires, role: "authenticated", jti: randomUUID(),
    })).toString("base64url");
    const accessToken = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${payload}.dGVzdA`;
    const refreshToken = randomUUID();
    tokens.set(accessToken, { userId: account.id, refreshToken });

    const session = {
      access_token: accessToken, refresh_token: refreshToken, token_type: "bearer",
      expires_in: 3600, expires_at: expires, user: authUser(account),
    };
    json(response, 200, session);
    return session;
  }

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1:54391");
    const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
    const account = accounts.find(({ id }) => id === tokens.get(token)?.userId);

    try {
      if (request.method === "POST" && url.pathname === "/auth/v1/token") {
        const body = await readJson(request);
        if (url.searchParams.get("grant_type") === "password") {
          stats.passwordAttempts++;
          const match = accounts.find(({ email }) => email === body.email);
          if (match && body.password === fixturePassword) return issueSession(response, match);
          return json(response, 400, { code: "invalid_credentials", msg: "Invalid login credentials" });
        }
        if (url.searchParams.get("grant_type") === "refresh_token") {
          // Supabase allows recent reuse so concurrent SSR requests receive one rotation.
          const now = Date.now();
          for (const [key, { until }] of recentlyRotated) if (until <= now) recentlyRotated.delete(key);
          const reuse = recentlyRotated.get(body.refresh_token);
          if (reuse && tokens.has(reuse.session.access_token)) return json(response, 200, reuse.session);
          const previous = [...tokens].find(([, session]) => session.refreshToken === body.refresh_token);
          const match = accounts.find(({ id }) => id === previous?.[1].userId);
          if (previous && match) {
            stats.refreshes++;
            tokens.delete(previous[0]);
            const session = issueSession(response, match);
            recentlyRotated.set(body.refresh_token, { until: now + 10_000, session });
            return;
          }
          return json(response, 400, { code: "refresh_token_not_found", msg: "Session expired" });
        }
      }

      if (url.pathname === "/auth/v1/user" && request.method === "GET" && account) {
        return json(response, 200, authUser(account));
      }
      if (url.pathname === "/auth/v1/logout" && request.method === "POST" && account) {
        stats.logouts++;
        tokens.delete(token);
        response.writeHead(204).end();
        return;
      }
      if (url.pathname === "/rest/v1/profiles" && request.method === "GET" && account) {
        await profileReadGate;
        const selected = account.active && account.role
          ? accounts.filter((person) => person.role && (account.role === "ADMIN" || person.id === account.id))
          : [];
        const profileId = url.searchParams.get("id");
        const activeFilter = url.searchParams.get("active");
        return json(response, 200, selected
          .filter((person) => !profileId || profileId === `eq.${person.id}`)
          .filter((person) => !activeFilter || activeFilter === `eq.${person.active}`)
          .map(({ id, fullName, role, active }) => ({ id, full_name: fullName, role, active })));
      }
      const functionName = url.pathname.slice("/rest/v1/rpc/".length);
      const args = catalogFunctions.get(functionName);
      if (db && request.method === "POST" && url.pathname.startsWith("/rest/v1/rpc/") && args) {
        if (functionName === "phase6_session" && !sessionRpcAvailable) {
          return json(response, 503, { message: "Session service unavailable" });
        }
        const body = await readJson(request);
        if (functionName === "phase8_refund" && uncommittedRefundOrderId && body.p_order === uncommittedRefundOrderId) {
          uncommittedRefundOrderId = undefined;
          return json(response, 200, {
            kind: "REFUND", status: "CONFIRMED", method: "DEMO_QR", simulated: true,
            amount: body.p_amount, reference: "FIXTURE-UNCOMMITTED", voucher: "FIXTURE-PC", at: new Date().toISOString(),
          });
        }
        const placeholders = args.map((_, index) => `$${index + 1}`).join(", ");
        const value = await db.transaction(async (tx) => {
          await tx.exec(token === fixtureServiceKey ? "set local role service_role" : account ? "set local role authenticated" : "set local role anon");
          await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(account ? { sub: account.id } : {})]);
          const { rows } = await tx.query<{ result: unknown }>(
            `select public.${functionName}(${placeholders}) as result`,
            args.map((key) => body[key] ?? null),
          );
          return rows[0].result;
        });
        return json(response, 200, value);
      }
      const uploadKey = url.pathname.match(/^\/storage\/v1\/object\/menu-images\/([a-f0-9-]+\.webp)$/)?.[1];
      if (db && uploadKey && request.method === "POST" && account) {
        const parts = [];
        for await (const chunk of request) parts.push(chunk as Buffer);
        const contents = Buffer.concat(parts);
        if (request.headers["content-type"] !== "image/webp" || contents.toString("ascii", 8, 12) !== "WEBP") {
          return json(response, 400, { message: "A WebP file is required" });
        }
        await db.transaction(async (tx) => {
          await tx.exec("set local role authenticated");
          await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: account.id })]);
          await tx.query("insert into storage.objects(bucket_id, name) values ('menu-images', $1)", [uploadKey]);
        });
        images.set(uploadKey, contents);
        return json(response, 200, { Key: `menu-images/${uploadKey}` });
      }
      const imageKey = url.pathname.split("/").pop() ?? "";
      if (request.method === "GET" && url.pathname.startsWith("/storage/v1/object/public/menu-images/") && images.has(imageKey)) {
        response.writeHead(200, { "Content-Type": "image/webp" }).end(images.get(imageKey));
        return;
      }
      return json(response, 401, { code: "session_not_found", msg: "Invalid session" });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
        const status = error.code === "42501" ? 403 : error.code === "23505" ? 409 : 400;
        return json(response, status, {
          code: error.code,
          message: error instanceof Error ? error.message : "Database fixture rejected the operation",
        });
      }
      return json(response, 500, { code: "fixture_error", msg: "Invalid fixture request" });
    }
  });

  return {
    stats,
    setSessionRpcAvailable(available: boolean) {
      sessionRpcAvailable = available;
    },
    acknowledgeRefundWithoutWrite(orderId: string) {
      uncommittedRefundOrderId = orderId;
    },
    pauseProfileReads() {
      let release!: () => void;
      profileReadGate = new Promise<void>((resolve) => { release = resolve; });
      return () => {
        profileReadGate = undefined;
        release();
      };
    },
    async start() {
      if (catalog) {
        const { migratedTestDatabase } = await import("../db/setup.mjs");
        db = await migratedTestDatabase();
        await db.exec(await readFile(join(__dirname, "../../supabase/seed.sql"), "utf8"));
        await db.exec(await readFile(join(__dirname, "../../supabase/backfill_phase5_menu_images.sql"), "utf8"));
        for (const { id, fullName, role, active } of accounts) {
          await db.query("insert into auth.users(id, email_confirmed_at) values ($1, now())", [id]);
          if (role) await db.query("insert into public.profiles(id, full_name, role, active) values ($1, $2, $3, $4)", [id, fullName, role, active]);
        }
        await db.exec(`
          update public.products set description = 'Cà phê pha với sữa đặc.' where name = 'Cà phê sữa';
          insert into public.ingredients(code, name, unit) values ('TEA_FIXTURE', 'Trà thử nghiệm', 'g');
          insert into public.recipes(product_id, version)
            select id, 1 from public.products where name = 'Trà đào cam sả';
          insert into public.recipe_items(recipe_id, ingredient_id, quantity)
            select r.id, i.id, 5 from public.recipes r
            join public.products p on p.id = r.product_id
            cross join public.ingredients i where p.name = 'Trà đào cam sả' and i.code = 'TEA_FIXTURE';
          update public.products set active = true where name = 'Trà đào cam sả';
          insert into public.product_variants(product_id, name, price_delta)
            select p.id, sizes.name, 0 from public.products p cross join (values ('Vừa'), ('Lớn')) sizes(name)
            where p.name = 'Cà phê sữa';
          insert into public.recipes(product_id, variant_id, version)
            select product_id, id, 1 from public.product_variants;
          insert into public.recipe_items(recipe_id, ingredient_id, quantity)
            select size_recipe.id, item.ingredient_id, item.quantity from public.recipes size_recipe
            join public.recipes base on base.product_id = size_recipe.product_id and base.variant_id is null
            join public.recipe_items item on item.recipe_id = base.id where size_recipe.variant_id is not null;
        `);
        if (ordering) await db.exec(`
          update public.ingredients set on_hand = 100 where code = 'TEA_FIXTURE';
          update public.product_variants set price_delta = 5000 where name = 'Lớn';
          insert into public.toppings(name,price) values ('Thạch cà phê', 6000);
          insert into public.product_toppings(product_id,topping_id)
            select p.id,t.id from public.products p cross join public.toppings t
            where p.name = 'Cà phê sữa' and t.name = 'Thạch cà phê';
          insert into public.topping_recipe_items(topping_id,ingredient_id,quantity)
            select t.id,i.id,2 from public.toppings t cross join public.ingredients i
            where t.name = 'Thạch cà phê' and i.code = 'CF';
          insert into coffee_private.recipe_customizations(recipe_id,ingredient_id,kind,choice,quantity)
            select r.id,i.id,'ice','LESS',75 from public.recipes r
            join public.product_variants v on v.id = r.variant_id cross join public.ingredients i
            where v.name = 'Lớn' and i.code = 'ICE';
        `);
      }
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(54391, "127.0.0.1", resolve);
      });
    },
    async stop() {
      try {
        if (server.listening) await new Promise<void>((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
          server.closeAllConnections();
        });
      } finally {
        await db?.close();
      }
    },
    async expireTable(code: string) {
      if (!db) throw new Error("Catalog fixture disabled");
      await db.query(`
        update public.table_sessions set expires_at = now() - interval '1 hour'
        where closed_at is null and table_id = (select id from public.dining_tables where code = $1)
      `, [code]);
    },
    async qrFor(code: string) {
      if (!db) throw new Error("Catalog fixture disabled");
      const token = randomBytes(32).toString("base64url");
      await db.transaction(async (tx) => {
        await tx.query(`
          update public.table_sessions set closed_at = now()
          where closed_at is null and table_id = (select id from public.dining_tables where code = $1)
        `, [code]);
        await tx.query(`
          insert into public.table_sessions(table_id, token_hash, expires_at)
          select id,$1,now() + interval '4 hours' from public.dining_tables where code = $2
        `, [createHash("sha256").update(token).digest("hex"), code]);
      });
      return `/menu?table=${token}`;
    },
    async changePrice(product: string, amount: number) {
      if (!db) throw new Error("Catalog fixture disabled");
      await db.query("update public.products set base_price = $1 where name = $2", [amount, product]);
    },
    async enableCustomizationDemo() {
      if (!db) throw new Error("Catalog fixture disabled");
      await db.exec(await readFile(join(__dirname, "../../supabase/seed_phase61_customization.sql"), "utf8"));
      await db.exec(`
        update public.ingredients set on_hand = greatest(on_hand, 2000) where code like 'DEMO61_%' or code = 'ICE';
        update public.products set active = true where name in ('Matcha Latte', 'Bạc xỉu');
      `);
    },
    async orderCount() {
      if (!db) throw new Error("Catalog fixture disabled");
      const { rows } = await db.query<{ count: number }>("select count(*)::int as count from public.orders");
      return rows[0].count;
    },
    async refundSnapshot(orderId: string) {
      if (!db) throw new Error("Ordering fixture disabled");
      const { rows } = await db.query<{
        status: string; refunds: number; vouchers: number; refundAudit: number; cancelAudit: number;
        held: number; released: number; onHand: Record<string, number>;
      }>(`select o.status,
        (select count(*)::int from public.payments p where p.order_id=o.id
          and p.kind='REFUND' and p.method='DEMO_QR' and p.status='CONFIRMED') refunds,
        (select count(*)::int from public.cash_vouchers v join public.payments p on p.id=v.payment_id
          where p.order_id=o.id and p.kind='REFUND' and v.direction='OUT' and v.category='DEMO_REFUND') vouchers,
        (select count(*)::int from public.audit_logs a join public.payments p on p.id=a.entity_id
          where a.entity='payments' and a.action='PAYMENT_REFUNDED' and a.actor_id is not null and p.order_id=o.id) "refundAudit",
        (select count(*)::int from public.audit_logs a where a.entity='orders' and a.entity_id=o.id
          and a.action='ORDER_TRANSITION' and a.metadata->>'to'='CANCELLED' and a.actor_id is not null) "cancelAudit",
        (select count(*)::int from public.reservations r where r.order_id=o.id and r.status='HELD') held,
        (select count(*)::int from public.reservations r where r.order_id=o.id and r.status='RELEASED') released,
        (select jsonb_object_agg(code,on_hand) from public.ingredients) "onHand"
        from public.orders o where o.id=$1`, [orderId]);
      return rows[0];
    },
    setActive(email: string, active: boolean) {
      const account = accounts.find((person) => person.email === email);
      if (!account) throw new Error("Unknown fixture employee");
      account.active = active;
    },
  };
}
