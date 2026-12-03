-- Phase 8 records a cash preference without extending a QR reservation.
alter table public.orders add column cash_requested_at timestamptz;
alter table public.payments
  add column simulated boolean generated always as (method in ('DEMO_QR', 'DEMO_TRANSFER')) stored,
  add column idempotency_key uuid,
  add column operation text,
  add column reason text,
  add constraint phase8_payment_operation check (
    (operation is null and idempotency_key is null and reason is null)
    or (operation is not null and idempotency_key is not null and (
      (operation = 'QR_SUCCESS' and kind = 'CHARGE' and method = 'DEMO_QR' and status = 'CONFIRMED' and reason is null)
      or (operation = 'QR_FAILURE' and kind = 'CHARGE' and method = 'DEMO_QR' and status = 'FAILED' and reason is null)
      or (operation = 'CASH_CONFIRMED' and kind = 'CHARGE' and method = 'CASH' and status = 'CONFIRMED' and reason is null)
      or (operation in ('REFUND', 'REFUND_CANCEL') and kind = 'REFUND' and status = 'CONFIRMED'
        and reason is not null and length(btrim(reason)) between 1 and 250)
    ))
  );
create unique index phase8_payment_operation_key on public.payments(order_id, idempotency_key)
  where idempotency_key is not null;
create unique index phase8_single_managed_charge on public.payments(order_id)
  where operation in ('QR_SUCCESS', 'CASH_CONFIRMED');
create index phase8_payments_by_order on public.payments(order_id);
create index phase8_confirmed_refunds_by_charge on public.payments(original_payment_id)
  where kind = 'REFUND' and status = 'CONFIRMED';

-- Keep existing RLS readers on their original columns, plus the simulation flag.
revoke select on public.payments from authenticated;
grant select (id, order_id, kind, method, status, amount, reference, confirmed_at,
  original_payment_id, actor_id, created_at, updated_at, simulated) on public.payments to authenticated;

-- Match the order lock used by checkout, employee transitions, and Cron.
create or replace function coffee_private.phase6_guard_charge_after_expiry() returns trigger
language plpgsql set search_path = '' as $$
declare
  order_row public.orders;
begin
  if new.kind = 'CHARGE' and new.status in ('PENDING', 'CONFIRMED') then
    select * into order_row from public.orders where id = new.order_id for update;
    if order_row.status = 'CANCELLED' then
      raise exception '% order cancelled', order_row.source;
    end if;
    if order_row.source = 'QR' and order_row.status in ('PENDING', 'ACCEPTED')
      and order_row.reservation_expires_at <= clock_timestamp() then
      raise exception 'ORDER_EXPIRED';
    end if;
  end if;
  return new;
end
$$;

create function coffee_private.phase8_assert_payable(p_order public.orders) returns void
language plpgsql set search_path = '' as $$
begin
  if p_order.status not in ('PENDING', 'ACCEPTED') or p_order.total <= 0 then
    raise exception 'PAYMENT_CLOSED';
  end if;
  if p_order.source = 'QR' and p_order.reservation_expires_at <= clock_timestamp() then
    raise exception 'ORDER_EXPIRED';
  end if;
  if exists (select 1 from public.payments p where p.order_id = p_order.id
    and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED')) then
    raise exception 'PAYMENT_CONFLICT';
  end if;
  if p_order.source = 'QR' and (
    not exists (select 1 from public.reservations r where r.order_id = p_order.id and r.status = 'HELD')
    or exists (select 1 from public.reservations r where r.order_id = p_order.id and r.status <> 'HELD')
  ) then
    raise exception 'PAYMENT_CLOSED';
  end if;
end
$$;

create function coffee_private.phase8_payment_result(p_payment uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('status', p.status, 'method', p.method, 'simulated', p.simulated,
    'kind', p.kind, 'amount', p.amount::text, 'reference', p.reference, 'at', p.confirmed_at, 'voucher', v.code)
  from public.payments p left join public.cash_vouchers v on v.payment_id = p.id
  where p.id = p_payment
$$;

create function coffee_private.phase8_record_payment(
  p_order uuid, p_method text, p_operation text, p_key uuid, p_amount bigint,
  p_actor uuid, p_original uuid, p_reason text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  payment public.payments;
  entry_id uuid := gen_random_uuid();
  confirmed boolean := p_operation <> 'QR_FAILURE';
begin
  insert into public.payments(id, order_id, kind, method, status, amount, reference, confirmed_at,
    actor_id, original_payment_id, idempotency_key, operation, reason)
  values (entry_id, p_order, case when p_original is null then 'CHARGE' else 'REFUND' end, p_method,
    case when confirmed then 'CONFIRMED' else 'FAILED' end, p_amount,
    'P8-' || replace(entry_id::text, '-', ''), case when confirmed then clock_timestamp() end,
    p_actor, p_original, p_key, p_operation, p_reason)
  returning * into payment;

  if confirmed then
    insert into public.cash_vouchers(code, direction, category, amount, payment_id, actor_id)
    values (case payment.kind when 'CHARGE' then 'PT-' else 'PC-' end || replace(entry_id::text, '-', ''),
      case payment.kind when 'CHARGE' then 'IN' else 'OUT' end,
      case when payment.simulated and payment.kind = 'CHARGE' then 'DEMO_COLLECTION'
        when payment.simulated then 'DEMO_REFUND'
        when payment.kind = 'CHARGE' then 'CUSTOMER_ADVANCE' else 'CUSTOMER_REFUND' end,
      payment.amount, payment.id, p_actor);
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata)
  values (p_actor, case when payment.kind = 'REFUND' then 'PAYMENT_REFUNDED'
      when confirmed then 'PAYMENT_CONFIRMED' else 'PAYMENT_FAILED' end, 'payments', payment.id,
    jsonb_build_object('orderId', p_order, 'method', p_method, 'simulated', payment.simulated,
      'reason', p_reason, 'originalPaymentId', p_original, 'amount', payment.amount));
  return coffee_private.phase8_payment_result(payment.id);
end
$$;

create function public.phase8_customer_payment(p_hash text, p_order uuid, p_key uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  order_row public.orders;
  existing public.payments;
begin
  if p_action is null or p_action not in ('REQUEST_CASH', 'QR_SUCCESS', 'QR_FAILURE')
    or (p_action <> 'REQUEST_CASH' and p_key is null) then
    raise exception 'INVALID_PAYMENT';
  end if;
  select o.* into order_row from public.orders o
    join public.table_sessions s on s.id = o.session_id and s.table_id = o.table_id
    join public.dining_tables t on t.id = s.table_id
    where o.id = p_order and o.source = 'QR' and s.token_hash = p_hash and p_hash ~ '^[0-9a-f]{64}$'
      and s.closed_at is null and s.expires_at > clock_timestamp() and t.active
    for update of o;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  -- Recheck wall time after waiting on the order lock, including for retries.
  if not exists (select 1 from public.table_sessions s join public.dining_tables t on t.id = s.table_id
    where s.id = order_row.session_id and s.closed_at is null and s.expires_at > clock_timestamp() and t.active) then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  select * into existing from public.payments where order_id = p_order and idempotency_key = p_key;
  if found then
    if existing.operation <> p_action then raise exception 'PAYMENT_KEY_CONFLICT'; end if;
    return coffee_private.phase8_payment_result(existing.id);
  end if;
  if p_action = 'REQUEST_CASH' and order_row.cash_requested_at is not null then
    return jsonb_build_object('cashRequested', true);
  end if;
  perform coffee_private.phase8_assert_payable(order_row);
  if p_action = 'REQUEST_CASH' then
    update public.orders set cash_requested_at = clock_timestamp() where id = p_order;
    return jsonb_build_object('cashRequested', true);
  end if;
  return coffee_private.phase8_record_payment(p_order, 'DEMO_QR', p_action, p_key, order_row.total, null, null, null);
end
$$;

create function coffee_private.phase8_money_actor(p_cancel boolean) returns public.profiles
language plpgsql set search_path = '' as $$
declare
  employee public.profiles;
  employee_role text := coffee_private.phase7_order_role();
begin
  if employee_role not in ('ADMIN', 'MANAGER', 'CASHIER') or (p_cancel and employee_role = 'CASHIER') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into employee from public.profiles where id = auth.uid() and active and role = employee_role for share;
  if not found then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return employee;
end
$$;

create function public.phase8_confirm_cash(p_order uuid, p_key uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  employee public.profiles := coffee_private.phase8_money_actor(false);
  order_row public.orders;
  existing public.payments;
begin
  if p_key is null then raise exception 'INVALID_PAYMENT'; end if;
  select * into order_row from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into existing from public.payments where order_id = p_order and idempotency_key = p_key;
  if found then
    if existing.operation <> 'CASH_CONFIRMED' then raise exception 'PAYMENT_KEY_CONFLICT'; end if;
    return coffee_private.phase8_payment_result(existing.id);
  end if;
  perform coffee_private.phase8_assert_payable(order_row);
  if order_row.source = 'QR' and order_row.cash_requested_at is null then
    raise exception 'CASH_NOT_REQUESTED';
  end if;
  return coffee_private.phase8_record_payment(p_order, 'CASH', 'CASH_CONFIRMED', p_key,
    order_row.total, employee.id, null, null);
end
$$;

-- Only pre-preparation funds can be returned here. The order mutex serializes refunds with
-- funding, lifecycle changes and reservation release. A final refund requires cancellation.
create function coffee_private.phase8_refundable(p_order public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'method', p.method, 'remaining', (p.amount - r.refunded)::text)
  from public.payments p cross join lateral (
    select coalesce(sum(amount), 0) refunded from public.payments
    where original_payment_id = p.id and kind = 'REFUND' and status = 'CONFIRMED'
  ) r
  where p.order_id = p_order.id and p.kind = 'CHARGE' and p.status = 'CONFIRMED'
    and p_order.status in ('PENDING', 'ACCEPTED') and p.amount = p_order.total
    and not exists (select 1 from public.payments q where q.order_id = p_order.id and q.kind = 'CHARGE'
      and (q.status = 'PENDING' or (q.status = 'CONFIRMED' and q.id <> p.id)))
    and not exists (select 1 from public.reservations where order_id = p_order.id and status = 'CONSUMED')
    and not exists (select 1 from public.stock_movements where order_id = p_order.id and type = 'OUT')
$$;

create function public.phase8_refund(
  p_order uuid, p_charge uuid, p_key uuid, p_amount bigint, p_expected_remaining bigint, p_reason text, p_cancel boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  employee public.profiles := coffee_private.phase8_money_actor(p_cancel);
  order_row public.orders;
  existing public.payments;
  refundable jsonb;
  remaining bigint;
  result jsonb;
  reason text := btrim(p_reason);
  action text := case when p_cancel then 'REFUND_CANCEL' else 'REFUND' end;
begin
  if p_key is null or p_charge is null or p_amount is null or p_amount <= 0
    or p_expected_remaining is null or p_expected_remaining <= 0 or p_cancel is null then
    raise exception 'INVALID_PAYMENT';
  end if;
  if reason is null or length(reason) not between 1 and 250 then raise exception 'REFUND_REASON_REQUIRED'; end if;
  select * into order_row from public.orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into existing from public.payments where order_id = p_order and idempotency_key = p_key;
  if found then
    if existing.operation <> action or existing.original_payment_id is distinct from p_charge
      or existing.amount <> p_amount or existing.reason is distinct from reason then
      raise exception 'PAYMENT_KEY_CONFLICT';
    end if;
    return coffee_private.phase8_payment_result(existing.id);
  end if;
  refundable := coffee_private.phase8_refundable(order_row);
  if refundable is null or refundable->>'id' <> p_charge::text then raise exception 'REFUND_BLOCKED'; end if;
  remaining := (refundable->>'remaining')::bigint;
  if p_amount > remaining then raise exception 'REFUND_LIMIT'; end if;
  if remaining <> p_expected_remaining then raise exception 'REFUND_BALANCE_CHANGED'; end if;
  if p_cancel and p_amount <> remaining then raise exception 'REFUND_BALANCE_CHANGED'; end if;
  if not p_cancel and p_amount = remaining then raise exception 'REFUND_NEEDS_CANCELLATION'; end if;

  result := coffee_private.phase8_record_payment(p_order, refundable->>'method', action, p_key,
    p_amount, employee.id, p_charge, reason);
  if p_cancel then
    perform coffee_private.phase7_cancel(array[p_order], employee.id, employee.full_name, reason, 'ORDER_TRANSITION');
  end if;
  return result;
end
$$;

-- Call from the same transaction as legitimate fulfillment. No employee or customer can issue it directly.
create function coffee_private.phase8_issue_invoice(p_order uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  order_row public.orders;
  invoice_id uuid;
begin
  select * into order_row from public.orders where id = p_order for update;
  if not found or order_row.status <> 'COMPLETED' then raise exception 'INVOICE_NOT_ELIGIBLE'; end if;
  select id into invoice_id from public.invoices where order_id = p_order;
  if found then return invoice_id; end if;
  if coffee_private.phase7_payment_status(p_order, order_row.total) <> 'PAID'
    or (select sum(line_total) from public.order_items where order_id = p_order) is distinct from order_row.total::numeric
    or not exists (select 1 from public.reservations where order_id = p_order)
    or exists (
      with recipe as (
        select s.ingredient_id, sum(s.quantity) qty
        from public.order_recipe_snapshots s join public.order_items i on i.id = s.order_item_id
        where i.order_id = p_order group by s.ingredient_id
      ), held as (
        select ingredient_id, qty, status from public.reservations where order_id = p_order
      ), issued as (
        select ingredient_id, sum(-qty_signed) qty from public.stock_movements
        where order_id = p_order and type = 'OUT' group by ingredient_id
      )
      select 1 from recipe r full join held h using (ingredient_id) full join issued s using (ingredient_id)
      where h.status is distinct from 'CONSUMED' or h.qty is distinct from r.qty or s.qty is distinct from r.qty
    ) then raise exception 'INVOICE_NOT_ELIGIBLE'; end if;
  insert into public.invoices(code, order_id, subtotal, total)
  values ('HD-' || order_row.code, p_order, order_row.total, order_row.total) returning id into invoice_id;
  return invoice_id;
end
$$;

create function coffee_private.phase8_payment_overview(p_order public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('cashRequested', p_order.cash_requested_at is not null,
    'entries', coalesce((select jsonb_agg(coffee_private.phase8_payment_result(p.id) order by p.confirmed_at, p.id)
      from public.payments p where p.order_id = p_order.id and p.status = 'CONFIRMED'), '[]'::jsonb))
$$;

create function coffee_private.phase8_invoice(p_order uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('code', i.code, 'subtotal', i.subtotal::text, 'total', i.total::text, 'issuedAt', i.issued_at)
  from public.invoices i where i.order_id = p_order
$$;

revoke all on function public.phase8_customer_payment(text, uuid, uuid, text),
  public.phase8_confirm_cash(uuid, uuid), public.phase8_refund(uuid, uuid, uuid, bigint, bigint, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.phase8_customer_payment(text, uuid, uuid, text) to service_role;
grant execute on function public.phase8_confirm_cash(uuid, uuid),
  public.phase8_refund(uuid, uuid, uuid, bigint, bigint, text, boolean) to authenticated;
revoke all on function coffee_private.phase8_assert_payable(public.orders), coffee_private.phase8_payment_result(uuid),
  coffee_private.phase8_record_payment(uuid, text, text, uuid, bigint, uuid, uuid, text),
  coffee_private.phase8_money_actor(boolean), coffee_private.phase8_refundable(public.orders),
  coffee_private.phase8_issue_invoice(uuid), coffee_private.phase8_payment_overview(public.orders),
  coffee_private.phase8_invoice(uuid) from public, anon, authenticated, service_role;

-- Extend the existing scoped customer and employee projections.
create or replace function coffee_private.phase6_order_result(p_order uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'code', o.code, 'table', coalesce(o.table_code_snapshot, t.code),
    'total', o.total::text, 'status', o.status, 'createdAt', o.created_at,
    'reservationExpiresAt', o.reservation_expires_at,
    'paymentStatus', coffee_private.phase7_payment_status(o.id, o.total),
    'payment', coffee_private.phase8_payment_overview(o), 'invoice', coffee_private.phase8_invoice(o.id),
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

create or replace function public.phase7_order_detail(p_order uuid) returns jsonb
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
    'refundableCharge', case when employee_role in ('ADMIN', 'MANAGER', 'CASHIER')
      then coffee_private.phase8_refundable(order_row) end,
    'cancellable', order_row.status in ('PENDING', 'ACCEPTED')
      and not exists (select 1 from public.payments p where p.order_id = p_order
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
      and not exists (select 1 from public.reservations r where r.order_id = p_order and r.status = 'CONSUMED'))
    || case when employee_role = 'STAFF' then jsonb_build_object('payment', null, 'invoice', null) else '{}'::jsonb end;
end
$$;

create or replace function public.phase7_orders(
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
    'simulatedPayment', exists (select 1 from public.payments p where p.order_id = f.id
      and p.kind = 'CHARGE' and p.status = 'CONFIRMED' and p.simulated),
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

-- Notify the same scoped feed when a customer selects cash.
create trigger phase8_cash_preference_feed after update of cash_requested_at on public.orders
  for each statement execute function coffee_private.phase7_notify();
