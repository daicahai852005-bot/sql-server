-- Phase 2: single-store schema. Supabase provides auth.users and client roles.
create table public.profiles (
 id uuid primary key references auth.users(id), full_name text not null check (length(trim(full_name))>0),
 role text not null check(role in ('ADMIN','MANAGER','STAFF','CASHIER','WAREHOUSE','ACCOUNTANT')), active boolean not null default true
);
create table public.dining_tables (id uuid primary key default gen_random_uuid(), code text not null unique, active boolean not null default true);
create table public.table_sessions (
 id uuid primary key default gen_random_uuid(), table_id uuid not null references public.dining_tables,
 token_hash text not null unique, expires_at timestamptz not null, closed_at timestamptz,
 unique(id,table_id)
);
create unique index one_open_session_per_table on public.table_sessions(table_id) where closed_at is null;
create table public.categories (id uuid primary key default gen_random_uuid(), name text not null unique, active boolean not null default true);
create table public.products (id uuid primary key default gen_random_uuid(), category_id uuid not null references public.categories, name text not null, description text, base_price bigint not null check(base_price>=0), image_url text, active boolean not null default true, unique(category_id,name));
create table public.product_variants (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products, name text not null, price_delta bigint not null default 0 check(price_delta>=0), active boolean not null default true, unique(product_id,name), unique(id,product_id));
create table public.toppings (id uuid primary key default gen_random_uuid(), name text not null unique, price bigint not null check(price>=0), active boolean not null default true);
create table public.product_toppings (product_id uuid references public.products, topping_id uuid references public.toppings, primary key(product_id,topping_id));
create table public.suppliers (id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, phone text, address text, active boolean not null default true);
create table public.ingredients (
 id uuid primary key default gen_random_uuid(), code text not null unique, name text not null, unit text not null check(unit in ('g','ml','piece')),
 on_hand numeric(18,6) not null default 0, reserved numeric(18,6) not null default 0,
 avg_cost numeric(24,8) not null default 0 check(avg_cost>=0), reorder_level numeric(18,6) not null default 0 check(reorder_level>=0),
 active boolean not null default true, check(on_hand>=reserved and reserved>=0)
);
create table public.recipes (
 id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products,
 variant_id uuid, version integer not null check(version>0), active boolean not null default true,
 foreign key(variant_id,product_id) references public.product_variants(id,product_id),
 unique nulls not distinct(product_id,variant_id,version)
);
create unique index active_recipe on public.recipes(product_id,variant_id) nulls not distinct where active;
create table public.recipe_items (recipe_id uuid references public.recipes, ingredient_id uuid references public.ingredients, quantity numeric(18,6) not null check(quantity>0), primary key(recipe_id,ingredient_id));
create table public.topping_recipe_items (topping_id uuid references public.toppings, ingredient_id uuid references public.ingredients, quantity numeric(18,6) not null check(quantity>0), primary key(topping_id,ingredient_id));
create table public.orders (
 id uuid primary key default gen_random_uuid(), code text not null unique, table_id uuid references public.dining_tables,
 session_id uuid, actor_id uuid references public.profiles, source text not null check(source in ('QR','POS')),
 status text not null default 'PENDING' check(status in ('PENDING','ACCEPTED','PREPARING','READY','SERVED','COMPLETED','CANCELLED')),
 total bigint not null check(total>=0), idempotency_key text not null, request_hash text not null, completed_at timestamptz,
 foreign key(session_id,table_id) references public.table_sessions(id,table_id),
 check((source='QR' and session_id is not null and table_id is not null and actor_id is null) or (source='POS' and actor_id is not null and session_id is null)),
 check((status='COMPLETED')=(completed_at is not null))
);
create unique index orders_qr_key on public.orders(session_id,idempotency_key) where source='QR';
create unique index orders_pos_key on public.orders(actor_id,idempotency_key) where source='POS';
create table public.order_items (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders, product_id uuid not null references public.products,
 name_snapshot text not null, variant_snapshot text, unit_price bigint not null check(unit_price>=0), qty integer not null check(qty>0),
 note text check(length(note)<=500), sugar text, ice text, line_total bigint not null check(line_total>=unit_price*qty)
);
create table public.order_item_toppings (
 id uuid primary key default gen_random_uuid(), order_item_id uuid not null references public.order_items, topping_id uuid not null references public.toppings,
 name_snapshot text not null, price_snapshot bigint not null check(price_snapshot>=0), qty integer not null check(qty>0), unique(order_item_id,topping_id)
);
create table public.order_recipe_snapshots (
 id uuid primary key default gen_random_uuid(), order_item_id uuid not null references public.order_items, ingredient_id uuid not null references public.ingredients,
 quantity numeric(18,6) not null check(quantity>0), unit text not null check(unit in ('g','ml','piece')), recipe_version integer not null check(recipe_version>0), unique(order_item_id,ingredient_id)
);
create table public.reservations (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders, ingredient_id uuid not null references public.ingredients,
 qty numeric(18,6) not null check(qty>0), status text not null check(status in ('HELD','CONSUMED','RELEASED')), unique(order_id,ingredient_id)
);
create table public.payments (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders,
 kind text not null check(kind in ('CHARGE','REFUND')), method text not null check(method in ('CASH','DEMO_QR','DEMO_TRANSFER')),
 status text not null check(status in ('PENDING','CONFIRMED','FAILED')), amount bigint not null check(amount>0),
 reference text not null unique, confirmed_at timestamptz, original_payment_id uuid references public.payments, actor_id uuid references public.profiles,
 check((kind='REFUND')=(original_payment_id is not null)), check((status='CONFIRMED')=(confirmed_at is not null))
);
create table public.invoices (
 id uuid primary key default gen_random_uuid(), code text not null unique, order_id uuid not null unique references public.orders,
 subtotal bigint not null check(subtotal>=0), total bigint not null check(total=subtotal), issued_at timestamptz not null default now()
);
create table public.invoice_adjustments (
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references public.invoices, payment_id uuid not null unique references public.payments,
 amount bigint not null check(amount>0), reason text not null check(length(trim(reason))>0), issued_at timestamptz not null default now()
);
create table public.purchase_receipts (
 id uuid primary key default gen_random_uuid(), code text not null unique, supplier_id uuid not null references public.suppliers,
 status text not null default 'DRAFT' check(status in ('DRAFT','POSTED','CANCELLED')), posted_at timestamptz, total bigint not null check(total>=0),
 actor_id uuid references public.profiles, check((status='POSTED')=(posted_at is not null))
);
create table public.purchase_items (
 id uuid primary key default gen_random_uuid(), receipt_id uuid not null references public.purchase_receipts, ingredient_id uuid not null references public.ingredients,
 qty numeric(18,6) not null check(qty>0), unit_cost numeric(24,8) not null check(unit_cost>=0),
 line_total bigint generated always as (round(qty*unit_cost)::bigint) stored, unique(receipt_id,ingredient_id)
);
create table public.stock_movements (
 id uuid primary key default gen_random_uuid(), ingredient_id uuid not null references public.ingredients,
 type text not null check(type in ('IN','OUT','ADJUSTMENT')), qty_signed numeric(18,6) not null check(qty_signed<>0),
 unit_cost_snapshot numeric(24,8) not null check(unit_cost_snapshot>=0), value bigint generated always as (round(abs(qty_signed)*unit_cost_snapshot)::bigint) stored,
 order_id uuid references public.orders, receipt_id uuid references public.purchase_receipts, event_key text not null unique,
 posted_at timestamptz not null default now(), actor_id uuid references public.profiles, reason text,
 check((type='IN' and qty_signed>0 and receipt_id is not null and order_id is null) or (type='OUT' and qty_signed<0 and order_id is not null and receipt_id is null) or (type='ADJUSTMENT' and order_id is null and receipt_id is null and length(trim(coalesce(reason,'')))>0))
);
create table public.expenses (
 id uuid primary key default gen_random_uuid(), category text not null, amount bigint not null check(amount>0),
 recognized_at timestamptz not null default now(), description text, actor_id uuid references public.profiles
);
create table public.cash_vouchers (
 id uuid primary key default gen_random_uuid(), code text not null unique, direction text not null check(direction in ('IN','OUT')),
 category text not null, amount bigint not null check(amount>0), payment_id uuid unique references public.payments,
 receipt_id uuid references public.purchase_receipts, expense_id uuid references public.expenses, posted_at timestamptz not null default now(), actor_id uuid references public.profiles,
 check(num_nonnulls(payment_id,receipt_id,expense_id)<=1), check((receipt_id is null and expense_id is null) or direction='OUT')
);
create table public.accounting_events (
 id uuid primary key default gen_random_uuid(), event_key text not null unique,
 kind text not null check(kind in ('REVENUE','COGS','REVENUE_ADJUSTMENT','OPERATING_EXPENSE','WASTE')),
 amount bigint not null check(amount>=0), order_id uuid references public.orders, expense_id uuid references public.expenses,
 adjustment_id uuid references public.invoice_adjustments, recognized_at timestamptz not null default now(),
 check((kind in ('REVENUE','COGS','WASTE') and order_id is not null and expense_id is null and adjustment_id is null) or
 (kind='OPERATING_EXPENSE' and expense_id is not null and order_id is null and adjustment_id is null) or
 (kind='REVENUE_ADJUSTMENT' and adjustment_id is not null and order_id is null and expense_id is null))
);
create unique index once_order_accounting_kind on public.accounting_events(order_id,kind) where order_id is not null;
create unique index once_expense_accounting on public.accounting_events(expense_id) where expense_id is not null;
create unique index once_adjustment_accounting on public.accounting_events(adjustment_id) where adjustment_id is not null;
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles, action text not null,
 entity text not null, entity_id uuid, metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
-- Explicit registry: do not alter unrelated Supabase tables.
do $$
declare t text;
begin
 foreach t in array array['profiles','dining_tables','table_sessions','categories','products','product_variants','toppings','product_toppings','suppliers','ingredients','recipes','recipe_items','topping_recipe_items','orders','order_items','order_item_toppings','order_recipe_snapshots','reservations','payments','invoices','invoice_adjustments','purchase_receipts','purchase_items','stock_movements','expenses','cash_vouchers','accounting_events','audit_logs'] loop
 if t <> 'audit_logs' then
 execute format('alter table public.%I add column created_at timestamptz not null default now(), add column updated_at timestamptz not null default now()',t);
 execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()',t);
 end if;
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select, insert, update, delete on public.%I to service_role',t);
 end loop;
end $$;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
create index orders_status_created on public.orders(status,created_at);
create index order_items_order on public.order_items(order_id);
create index toppings_item on public.order_item_toppings(order_item_id);
create index snapshots_item on public.order_recipe_snapshots(order_item_id);
create index payments_order on public.payments(order_id);
create index movements_ingredient_date on public.stock_movements(ingredient_id,posted_at);
create index accounting_recognized_kind on public.accounting_events(recognized_at,kind);
