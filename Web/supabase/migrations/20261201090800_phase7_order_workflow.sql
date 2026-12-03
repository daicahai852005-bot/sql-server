-- Phase 7 exposes order workflows through employee-scoped RPCs.
create function coffee_private.phase7_order_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.active_employee_role();
begin
  if employee_role is null or employee_role not in ('ADMIN', 'MANAGER', 'STAFF', 'CASHIER') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return employee_role;
end
$$;

create function coffee_private.phase7_can_read(p_role text, p_order public.orders, p_actor uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_role in ('ADMIN', 'MANAGER', 'CASHIER') or (p_role = 'STAFF' and
    (p_order.status not in ('COMPLETED', 'CANCELLED') or
      (p_order.source = 'POS' and p_order.actor_id = p_actor)))
$$;

create function coffee_private.phase7_payment_status(p_order uuid, p_total bigint) returns text
language sql stable set search_path = '' as $$
  select case
    when charged > 0 and refunded >= charged then 'REFUNDED'
    when refunded > 0 then 'PARTIALLY_REFUNDED'
    when charged > 0 and charged >= p_total then 'PAID'
    when pending then 'PENDING' when failed then 'FAILED' else 'UNPAID'
  end from (
    select coalesce(sum(amount) filter (where kind = 'CHARGE' and status = 'CONFIRMED'), 0) charged,
           coalesce(sum(amount) filter (where kind = 'REFUND' and status = 'CONFIRMED'), 0) refunded,
           bool_or(kind = 'CHARGE' and status = 'PENDING') pending,
           bool_or(kind = 'CHARGE' and status = 'FAILED') failed
    from public.payments p where p.order_id = p_order
  ) p
$$;

create or replace function coffee_private.phase6_order_result(p_order uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'code', o.code, 'table', coalesce(o.table_code_snapshot, t.code),
    'total', o.total::text, 'status', o.status, 'createdAt', o.created_at,
    'reservationExpiresAt', o.reservation_expires_at,
    'paymentStatus', coffee_private.phase7_payment_status(o.id, o.total),
    'lines', coalesce((select jsonb_agg(jsonb_build_object(
      'name', li.name_snapshot, 'variant', li.variant_snapshot, 'quantity', li.qty,
      'note', li.note, 'sugar', li.sugar, 'ice', li.ice,
      'unitPrice', li.unit_price::text, 'lineTotal', li.line_total::text,
      'toppings', coalesce((select jsonb_agg(jsonb_build_object(
        'name', top.name_snapshot, 'price', top.price_snapshot::text, 'quantity', top.qty
      ) order by top.name_snapshot, top.id)
      from public.order_item_toppings top where top.order_item_id = li.id), '[]'::jsonb)
    ) order by li.name_snapshot, li.id)
    from public.order_items li where li.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o left join public.dining_tables t on t.id = o.table_id
  where o.id = p_order
$$;

create index phase7_order_audit on public.audit_logs(entity_id, created_at, id)
  where entity = 'orders' and action in ('ORDER_TRANSITION', 'QR_RESERVATION_EXPIRED');
create index phase7_order_by_table on public.orders(table_id, status);
create index phase7_expirable_qr on public.orders(reservation_expires_at, id)
  where source = 'QR' and status in ('PENDING', 'ACCEPTED');

create function coffee_private.phase7_timeline(p_order uuid, p_employees boolean) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(event order by at, sequence, event_id), '[]'::jsonb)
  from (
    select o.created_at as at, 0 as sequence, o.id as event_id,
      jsonb_build_object('status', 'PENDING', 'at', o.created_at)
        || case when p_employees then jsonb_build_object('employee', p.full_name) else '{}'::jsonb end as event
    from public.orders o left join public.profiles p on p.id = o.actor_id where o.id = p_order
    union all
    select a.created_at, 1, a.id, jsonb_build_object(
      'status', coalesce(a.metadata->>'to', 'CANCELLED'), 'at', a.created_at,
      'expired', a.action = 'QR_RESERVATION_EXPIRED'
    ) || case when p_employees then jsonb_build_object(
      'employee', coalesce(a.metadata->>'employee', p.full_name), 'reason', a.metadata->>'reason'
    ) else '{}'::jsonb end
    from public.audit_logs a left join public.profiles p on p.id = a.actor_id
    where a.entity_id = p_order and a.entity = 'orders'
      and a.action in ('ORDER_TRANSITION', 'QR_RESERVATION_EXPIRED')
  ) stages
$$;

create function coffee_private.phase7_last_order_change(p_order uuid, p_changed timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select greatest(p_changed,
    (select max(updated_at) from public.payments where order_id = p_order),
    (select max(created_at) from public.audit_logs
      where entity_id = p_order and entity = 'orders' and action in ('ORDER_TRANSITION', 'QR_RESERVATION_EXPIRED')))
$$;

create or replace function public.phase6_track_order(p_hash text, p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coffee_private.phase6_order_result(o.id) || jsonb_build_object(
    'updatedAt', coffee_private.phase7_last_order_change(o.id, o.updated_at),
    'timeline', coffee_private.phase7_timeline(o.id, false))
  from public.orders o
  join public.table_sessions s on s.id = o.session_id and s.table_id = o.table_id
  join public.dining_tables t on t.id = s.table_id
  where o.id = p_order and o.source = 'QR' and s.token_hash = p_hash and p_hash ~ '^[0-9a-f]{64}$'
    and s.closed_at is null and s.expires_at > statement_timestamp() and t.active
$$;

create function public.phase7_order_detail(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.phase7_order_role();
  order_row public.orders;
begin
  select * into order_row from public.orders o where o.id = p_order
    and coffee_private.phase7_can_read(employee_role, o, auth.uid());
  if not found then return null; end if;
  return coffee_private.phase6_order_result(p_order) || jsonb_build_object(
    'updatedAt', coffee_private.phase7_last_order_change(p_order, order_row.updated_at), 'source', order_row.source,
    'timeline', coffee_private.phase7_timeline(p_order, true),
    'cancellable', order_row.status in ('PENDING', 'ACCEPTED')
      and not exists (select 1 from public.payments p where p.order_id = p_order
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
      and not exists (select 1 from public.reservations r where r.order_id = p_order and r.status = 'CONSUMED'));
end
$$;

create function public.phase7_orders(
  p_code text, p_table text, p_status text, p_payment text, p_day date,
  p_oldest boolean, p_history boolean, p_page integer
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.phase7_order_role();
  employee_id uuid := auth.uid();
  counts jsonb;
  rows jsonb;
  more boolean;
begin
  if p_page is null or p_page not between 1 and 500 or length(p_code) > 32 or length(p_table) > 20 then
    raise exception 'INVALID_FILTER' using errcode = '22023';
  end if;

  select coalesce(jsonb_object_agg(status, quantity), '{}') into counts
  from (
    select o.status, count(*) as quantity from public.orders o
    where coffee_private.phase7_can_read(employee_role, o, employee_id) group by o.status
  ) totals;

  with filtered as (
    select o.id, o.code, o.created_at, o.updated_at, o.source, o.status, o.total, o.actor_id, o.table_id,
      coalesce(o.table_code_snapshot, t.code) as table_code
    from public.orders o left join public.dining_tables t on t.id = o.table_id
    where coffee_private.phase7_can_read(employee_role, o, employee_id)
      and (p_history is null or p_history = (o.status in ('COMPLETED', 'CANCELLED')))
      and (p_code is null or strpos(o.code, upper(p_code)) > 0)
      and (p_table is null or coalesce(o.table_code_snapshot, t.code) = upper(p_table))
      and (p_status is null or o.status = p_status)
      and (p_payment is null or coffee_private.phase7_payment_status(o.id, o.total) = p_payment)
      and (p_day is null or (o.created_at >= (p_day::timestamp at time zone 'Asia/Ho_Chi_Minh')
        and o.created_at < ((p_day + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh')))
    order by case when p_oldest then o.created_at end asc, o.created_at desc, o.id
    limit 25 offset (p_page - 1) * 24
  ), page as (
    select f.*, row_number() over (
      order by case when p_oldest then f.created_at end asc, f.created_at desc, f.id
    ) as position from filtered f
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'code', f.code, 'table', f.table_code, 'createdAt', f.created_at,
    'updatedAt', coffee_private.phase7_last_order_change(f.id, f.updated_at),
    'status', f.status, 'source', f.source, 'total', f.total::text,
    'quantity', (select coalesce(sum(qty), 0) from public.order_items where order_id = f.id),
    'paymentStatus', coffee_private.phase7_payment_status(f.id, f.total),
    'employee', coalesce((select a.metadata->>'employee' from public.audit_logs a
      where a.entity_id = f.id and a.entity = 'orders' and a.action = 'ORDER_TRANSITION'
      order by a.created_at desc, a.id desc limit 1), (select p.full_name from public.profiles p where p.id = f.actor_id))
  ) order by position) filter (where position <= 24), '[]'), count(*) > 24 into rows, more from page f;

  return jsonb_build_object('orders', rows, 'counts', counts, 'hasMore', more and p_page < 500,
    'asOf', statement_timestamp(),
    'pendingRecent', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'code', code, 'at', created_at)
      order by created_at desc, id) from (
        select id, code, created_at from public.orders where status = 'PENDING'
        order by created_at desc, id limit 32
      ) pending), '[]'));
end
$$;

create function coffee_private.phase7_edge(p_from text, p_to text) returns boolean
language sql immutable set search_path = '' as $$
  select (p_from, p_to) in (('PENDING', 'ACCEPTED'), ('ACCEPTED', 'PREPARING'),
    ('PREPARING', 'READY'), ('READY', 'SERVED'), ('SERVED', 'COMPLETED'),
    ('PENDING', 'CANCELLED'), ('ACCEPTED', 'CANCELLED'), ('PREPARING', 'CANCELLED'),
    ('READY', 'CANCELLED'), ('SERVED', 'CANCELLED'))
$$;

-- Callers lock orders first. Both employee cancellation and Cron use the same release path.
create function coffee_private.phase7_cancel(
  p_ids uuid[], p_actor uuid, p_employee text, p_reason text, p_action text
) returns integer language plpgsql set search_path = '' as $$
begin
  if cardinality(p_ids) = 0 then return 0; end if;
  perform 1 from public.ingredients i where exists (
    select 1 from public.reservations r where r.order_id = any(p_ids)
      and r.ingredient_id = i.id and r.status = 'HELD'
  ) order by i.id for update;
  update public.ingredients i set reserved = i.reserved - held.qty
  from (select ingredient_id, sum(qty) as qty from public.reservations
    where order_id = any(p_ids) and status = 'HELD' group by ingredient_id) held
  where i.id = held.ingredient_id;
  update public.reservations set status = 'RELEASED' where order_id = any(p_ids) and status = 'HELD';
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata, created_at)
  select p_actor, p_action, 'orders', o.id, jsonb_build_object('from', o.status, 'to', 'CANCELLED',
    'employee', p_employee, 'reason', p_reason, 'reservationStatus', 'RELEASED'), clock_timestamp()
  from public.orders o where o.id = any(p_ids);
  update public.orders set status = 'CANCELLED' where id = any(p_ids);
  return cardinality(p_ids);
end
$$;

create function public.phase7_transition(p_order uuid, p_expected text, p_target text, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.phase7_order_role();
  employee_id uuid := auth.uid();
  employee_name text;
  order_row public.orders;
begin
  if employee_role = 'CASHIER' then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select full_name into employee_name from public.profiles
  where id = employee_id and role = employee_role and active for share;
  if not found then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into order_row from public.orders o where o.id = p_order
    and coffee_private.phase7_can_read(employee_role, o, employee_id) for update;
  if not found then raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002'; end if;
  if order_row.status is distinct from p_expected then raise exception 'ORDER_CHANGED'; end if;
  if coffee_private.phase7_edge(order_row.status, p_target) is not true then raise exception 'INVALID_TRANSITION'; end if;

  if p_target = 'PREPARING' and order_row.source = 'QR'
    and coffee_private.phase7_payment_status(p_order, order_row.total) <> 'PAID' then
    raise exception 'PAYMENT_REQUIRED';
  end if;
  if p_target not in ('ACCEPTED', 'CANCELLED') or (p_target = 'CANCELLED'
    and order_row.status not in ('PENDING', 'ACCEPTED')) then raise exception 'PHASE_DISABLED'; end if;

  if p_target = 'ACCEPTED' then
    if order_row.source = 'QR' and order_row.reservation_expires_at <= clock_timestamp()
      and not exists (select 1 from public.payments p where p.order_id = p_order
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED')) then
      raise exception 'ORDER_EXPIRED';
    end if;
    update public.orders set status = p_target where id = p_order;
    insert into public.audit_logs(actor_id, action, entity, entity_id, metadata, created_at)
    values (employee_id, 'ORDER_TRANSITION', 'orders', p_order,
      jsonb_build_object('from', order_row.status, 'to', p_target, 'employee', employee_name), clock_timestamp());
  else
    if p_reason is null or length(btrim(p_reason)) not between 1 and 250 then raise exception 'REASON_REQUIRED'; end if;
    if exists (select 1 from public.payments p where p.order_id = p_order
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
      or exists (select 1 from public.reservations r where r.order_id = p_order and r.status = 'CONSUMED') then
      raise exception 'CANCELLATION_BLOCKED';
    end if;
    perform coffee_private.phase7_cancel(array[p_order], employee_id, employee_name, btrim(p_reason), 'ORDER_TRANSITION');
  end if;
  return p_target;
end
$$;

create or replace function public.phase6_release_expired(p_limit integer default 50) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  candidates uuid[];
  expired uuid[];
begin
  select array(select o.id from public.orders o
    where o.source = 'QR' and o.status in ('PENDING', 'ACCEPTED') and o.reservation_expires_at <= statement_timestamp()
      and not exists (select 1 from public.payments p where p.order_id = o.id
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
      and not exists (select 1 from public.reservations r where r.order_id = o.id and r.status = 'CONSUMED')
    order by o.reservation_expires_at, o.id
    limit greatest(1, least(coalesce(p_limit, 50), 100)) for update skip locked)
  into candidates;
  -- Recheck payment and stock state after obtaining the order locks.
  select array(select o.id from public.orders o where o.id = any(candidates)
    and o.status in ('PENDING', 'ACCEPTED') and not exists (select 1 from public.payments p where p.order_id = o.id
      and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
    and not exists (select 1 from public.reservations r where r.order_id = o.id and r.status = 'CONSUMED'))
  into expired;
  return coffee_private.phase7_cancel(expired, null, null, null, 'QR_RESERVATION_EXPIRED');
end
$$;

create or replace function coffee_private.phase6_guard_charge_after_expiry() returns trigger
language plpgsql set search_path = '' as $$
declare
  order_source text;
begin
  if new.kind = 'CHARGE' and new.status in ('PENDING', 'CONFIRMED') then
    select o.source into order_source from public.orders o
    where o.id = new.order_id and o.status = 'CANCELLED' for update;
    if order_source = 'QR' then raise exception 'QR order cancelled'; end if;
    if order_source = 'POS' then raise exception 'POS order cancelled'; end if;
  end if;
  return new;
end
$$;

create function coffee_private.phase7_guard_table() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'table_sessions' then
    if exists (select 1 from public.orders o where o.session_id = old.id
      and o.status not in ('COMPLETED', 'CANCELLED')) then raise exception 'TABLE_HAS_ORDERS'; end if;
  elsif exists (select 1 from public.orders o where o.table_id = old.id
    and o.status not in ('COMPLETED', 'CANCELLED')) then
    raise exception 'TABLE_HAS_ORDERS';
  end if;
  return new;
end
$$;
create trigger phase7_guard_session_close before update of closed_at on public.table_sessions
  for each row when (old.closed_at is null and new.closed_at is not null)
  execute function coffee_private.phase7_guard_table();
create trigger phase7_guard_table_deactivate before update of active on public.dining_tables
  for each row when (old.active and not new.active)
  execute function coffee_private.phase7_guard_table();

create or replace function public.phase5_admin_tables() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform coffee_private.require_menu_manager();
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id', t.id, 'code', t.code, 'active', t.active, 'sessionId', s.id, 'expiresAt', s.expires_at,
    'sessionStatus', case when s.id is null then 'closed' when s.expires_at <= statement_timestamp() then 'expired' else 'open' end,
    'pendingOrders', orders.pending, 'activeOrders', orders.active, 'completedOrders', orders.completed
  ) order by t.code, t.id)
  from public.dining_tables t left join public.table_sessions s on s.table_id = t.id and s.closed_at is null
  cross join lateral (
    select count(*) filter (where o.status = 'PENDING') as pending,
      count(*) filter (where o.status in ('ACCEPTED', 'PREPARING', 'READY', 'SERVED')) as active,
      count(*) filter (where o.status = 'COMPLETED') as completed
    from public.orders o where o.table_id = t.id
  ) orders), '[]');
end
$$;

-- Publish a revision only. Order and payment rows never enter this publication.
create table public.order_feed (
  id boolean primary key default true check (id),
  revision bigint not null default 0
);
insert into public.order_feed default values;
alter table public.order_feed enable row level security;
revoke all on public.order_feed from public, anon, authenticated, service_role;
grant select on public.order_feed to authenticated;
create policy active_order_employee_read on public.order_feed for select to authenticated
  using ((select coffee_private.active_employee_role()) in ('ADMIN', 'MANAGER', 'STAFF', 'CASHIER'));

create function coffee_private.phase7_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.order_feed set revision = revision + 1 where id;
  return null;
end
$$;
create trigger phase7_order_feed after insert or update of status on public.orders
  for each statement execute function coffee_private.phase7_notify();
create trigger phase7_payment_feed after insert or update or delete on public.payments
  for each statement execute function coffee_private.phase7_notify();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables)
    and not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_feed') then
    alter publication supabase_realtime add table public.order_feed;
  end if;
end
$$;

revoke all on function coffee_private.phase7_order_role(), coffee_private.phase7_can_read(text,public.orders,uuid),
  coffee_private.phase7_payment_status(uuid,bigint), coffee_private.phase7_timeline(uuid,boolean),
  coffee_private.phase7_last_order_change(uuid,timestamptz),
  coffee_private.phase7_edge(text,text), coffee_private.phase7_cancel(uuid[],uuid,text,text,text),
  coffee_private.phase7_guard_table(), coffee_private.phase7_notify()
  from public, anon, authenticated, service_role;
revoke all on function public.phase7_orders(text,text,text,text,date,boolean,boolean,integer),
  public.phase7_order_detail(uuid), public.phase7_transition(uuid,text,text,text)
  from public, anon, authenticated, service_role;
grant execute on function public.phase7_orders(text,text,text,text,date,boolean,boolean,integer),
  public.phase7_order_detail(uuid), public.phase7_transition(uuid,text,text,text) to authenticated;
