-- Check the entire frozen issue, including every line's contribution.
create function coffee_private.phase10_matched_issue(p_order uuid) returns boolean
language sql stable set search_path = '' as $$
  with recipe as (
    select s.ingredient_id, sum(s.quantity) qty
    from public.order_recipe_snapshots s join public.order_items i on i.id = s.order_item_id
    where i.order_id = p_order group by s.ingredient_id
  ), consumed as (
    select ingredient_id, qty, status from public.reservations where order_id = p_order
  ), issued as (
    select ingredient_id, sum(-qty_signed) qty from public.stock_movements
    where order_id = p_order and type = 'OUT' group by ingredient_id
  )
  select exists (select 1 from recipe) and not exists (
    select 1 from recipe r full join consumed h using (ingredient_id) full join issued s using (ingredient_id)
    where h.status is distinct from 'CONSUMED' or h.qty is distinct from r.qty or s.qty is distinct from r.qty
  ) and not exists (
    select 1 from public.order_items i where i.order_id = p_order
      and not exists (select 1 from public.order_recipe_snapshots s where s.order_item_id = i.id)
  )
$$;
revoke all on function coffee_private.phase10_matched_issue(uuid) from public, anon, authenticated, service_role;

-- Use the same business instant for the invoice and both sales events.
create or replace function coffee_private.phase8_issue_invoice(p_order uuid) returns uuid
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
    or not coffee_private.phase10_matched_issue(p_order)
  then raise exception 'INVOICE_NOT_ELIGIBLE'; end if;
  insert into public.invoices(code, order_id, subtotal, total, issued_at)
  values ('HD-' || order_row.code, p_order, order_row.total, order_row.total, order_row.completed_at) returning id into invoice_id;
  return invoice_id;
end
$$;

-- Preserve the Phase 9 workflow for transitions that do not settle a sale.
alter function public.phase7_transition(uuid,text,text,text) set schema coffee_private;
alter function coffee_private.phase7_transition(uuid,text,text,text) rename to phase10_inventory_transition;
revoke all on function coffee_private.phase10_inventory_transition(uuid,text,text,text)
  from public, anon, authenticated, service_role;

create function public.phase7_transition(p_order uuid, p_expected text, p_target text, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
  order_row public.orders;
  issue_cost bigint;
  invoice_id uuid;
  finished_at timestamptz;
begin
  if p_target is distinct from 'COMPLETED' then
    return coffee_private.phase10_inventory_transition(p_order, p_expected, p_target, p_reason);
  end if;

  actor := coffee_private.phase9_actor(array['ADMIN', 'MANAGER', 'STAFF']);
  select * into order_row from public.orders where id = p_order for update;
  if not found or not (
    coffee_private.phase7_can_read(actor.role, order_row, actor.id)
    or (order_row.status = 'COMPLETED' and exists (select 1 from public.audit_logs a where a.entity = 'orders'
      and a.entity_id = p_order and a.actor_id = actor.id and a.action = 'ORDER_TRANSITION'
      and a.metadata->>'to' = 'COMPLETED'))
  ) then raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002'; end if;
  if p_expected = 'SERVED' and order_row.status = 'COMPLETED' and exists (
    select 1 from public.accounting_events where event_key = 'phase10:revenue:' || p_order
  ) then return 'COMPLETED'; end if;
  if order_row.status is distinct from p_expected then raise exception 'ORDER_CHANGED'; end if;
  if order_row.status <> 'SERVED' then raise exception 'INVALID_TRANSITION'; end if;
  if coffee_private.phase7_payment_status(p_order, order_row.total) <> 'PAID'
    or exists (select 1 from public.payments where order_id = p_order and kind = 'CHARGE' and status = 'PENDING')
  then raise exception 'COMPLETION_PAYMENT_REQUIRED'; end if;

  issue_cost := coffee_private.phase9_frozen_issue_cost(p_order);
  if issue_cost is null then raise exception 'STOCK_RESERVATION_MISMATCH'; end if;

  finished_at := clock_timestamp();
  update public.orders set status = 'COMPLETED', completed_at = finished_at where id = p_order;
  invoice_id := coffee_private.phase8_issue_invoice(p_order);
  insert into public.accounting_events(event_key, kind, amount, order_id, recognized_at)
  values ('phase10:revenue:' || p_order, 'REVENUE', order_row.total, p_order, finished_at),
    ('phase10:cogs:' || p_order, 'COGS', issue_cost, p_order, finished_at);
  perform coffee_private.phase9_audit(actor.id, 'ORDER_TRANSITION', 'orders', p_order,
    jsonb_build_object('from', 'SERVED', 'to', 'COMPLETED', 'employee', actor.full_name,
      'invoiceId', invoice_id, 'revenue', order_row.total, 'cogs', issue_cost));
  return 'COMPLETED';
end
$$;

revoke all on function public.phase7_transition(uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.phase7_transition(uuid,text,text,text) to authenticated;

-- Complete orders are refundable only when documented as recognized sales.
-- After stock issue, refund of an open order must be coupled to cancellation.
create or replace function coffee_private.phase8_refundable(p_order public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'method', p.method, 'remaining', (p.amount - r.refunded)::text)
  from public.payments p cross join lateral (
    select coalesce(sum(amount), 0) refunded from public.payments
    where original_payment_id = p.id and kind = 'REFUND' and status = 'CONFIRMED'
  ) r
  where p.order_id = p_order.id and p.kind = 'CHARGE' and p.status = 'CONFIRMED'
    and p.amount = p_order.total
    and not exists (select 1 from public.payments q where q.order_id = p_order.id and q.kind = 'CHARGE'
      and (q.status = 'PENDING' or (q.status = 'CONFIRMED' and q.id <> p.id)))
    and case
      when p_order.status in ('PENDING', 'ACCEPTED') then
        not exists (select 1 from public.reservations where order_id = p_order.id and status = 'CONSUMED')
        and not exists (select 1 from public.stock_movements where order_id = p_order.id and type = 'OUT')
      when p_order.status in ('PREPARING', 'READY', 'SERVED') then
        coffee_private.phase10_matched_issue(p_order.id)
      when p_order.status = 'COMPLETED' then
        exists (select 1 from public.invoices where order_id = p_order.id)
        and exists (select 1 from public.accounting_events where order_id = p_order.id and kind = 'REVENUE')
      else false
    end
$$;

create or replace function public.phase8_refund(
  p_order uuid, p_charge uuid, p_key uuid, p_amount bigint, p_expected_remaining bigint, p_reason text, p_cancel boolean
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  employee public.profiles := coffee_private.phase8_money_actor(p_cancel);
  order_row public.orders;
  existing public.payments;
  refundable jsonb;
  remaining bigint;
  result jsonb;
  adjustment uuid;
  issue_cost bigint;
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
  if order_row.status = 'COMPLETED' then
    if p_cancel then raise exception 'REFUND_BLOCKED'; end if;
  elsif not p_cancel and (p_amount = remaining or order_row.status in ('PREPARING', 'READY', 'SERVED')) then
    raise exception 'REFUND_NEEDS_CANCELLATION';
  end if;

  result := coffee_private.phase8_record_payment(p_order, refundable->>'method', action, p_key,
    p_amount, employee.id, p_charge, reason);
  if order_row.status = 'COMPLETED' then
    insert into public.invoice_adjustments(invoice_id, payment_id, amount, reason, issued_at)
    select i.id, p.id, p.amount, p.reason, p.confirmed_at
    from public.invoices i join public.payments p on p.order_id = i.order_id
    where i.order_id = p_order and p.idempotency_key = p_key returning id into adjustment;
    insert into public.accounting_events(event_key, kind, amount, adjustment_id, recognized_at)
    values ('phase10:adjustment:' || adjustment, 'REVENUE_ADJUSTMENT', p_amount, adjustment,
      (result->>'at')::timestamptz);
    perform coffee_private.phase9_audit(employee.id, 'REVENUE_ADJUSTED', 'invoice_adjustments', adjustment,
      jsonb_build_object('orderId', p_order, 'reason', reason, 'amount', p_amount));
  elsif p_cancel and order_row.status in ('PREPARING', 'READY', 'SERVED') then
    issue_cost := coffee_private.phase9_frozen_issue_cost(p_order);
    update public.orders set status = 'CANCELLED' where id = p_order;
    insert into public.accounting_events(event_key, kind, amount, order_id, recognized_at)
    values ('phase10:waste:' || p_order, 'WASTE', issue_cost, p_order, clock_timestamp());
    perform coffee_private.phase9_audit(employee.id, 'ORDER_TRANSITION', 'orders', p_order,
      jsonb_build_object('from', order_row.status, 'to', 'CANCELLED', 'employee', employee.full_name,
        'reason', reason, 'reservationStatus', 'CONSUMED', 'waste', issue_cost));
  elsif p_cancel then
    perform coffee_private.phase7_cancel(array[p_order], employee.id, employee.full_name, reason, 'ORDER_TRANSITION');
  end if;
  return result;
end
$$;

-- New documents are posted via the accounting RPCs. Keep their source dates immutable.
create trigger immutable_expense before update or delete on public.expenses
  for each row execute function public.prevent_mutation();
create index phase10_accounting_by_date on public.accounting_events(recognized_at, id);
create index phase10_vouchers_by_date on public.cash_vouchers(posted_at, id);
create index phase10_expenses_by_date on public.expenses(recognized_at, id);
create index phase10_invoices_by_date on public.invoices(issued_at, id);
create index phase10_vouchers_by_receipt on public.cash_vouchers(receipt_id) where receipt_id is not null;
create index phase10_vouchers_by_expense on public.cash_vouchers(expense_id) where expense_id is not null;

create function public.phase10_record_expense(
  p_key uuid, p_category text, p_amount bigint, p_day date, p_description text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles := coffee_private.phase9_actor(array['ADMIN', 'ACCOUNTANT']);
  existing public.expenses;
  current_day date := (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
  recognized timestamptz;
begin
  p_category := btrim(p_category);
  p_description := btrim(p_description);
  if p_key is null or p_category is null or length(p_category) not between 1 and 80
    or p_amount is null or p_amount <= 0 or p_day is null or p_day < date '2000-01-01' or p_day > current_day
    or p_description is null or length(p_description) not between 1 and 250
  then raise exception 'INVALID_ACCOUNTING_INPUT'; end if;
  recognized := case when p_day = current_day then clock_timestamp()
    else p_day::timestamp at time zone 'Asia/Ho_Chi_Minh' end;

  insert into public.expenses(id, category, amount, recognized_at, description, actor_id)
  values (p_key, p_category, p_amount, recognized, p_description, actor.id)
  on conflict (id) do nothing;
  if not found then
    select * into existing from public.expenses where id = p_key;
    if (existing.category, existing.amount, (existing.recognized_at at time zone 'Asia/Ho_Chi_Minh')::date,
        existing.description, existing.actor_id) is distinct from (p_category, p_amount, p_day, p_description, actor.id)
      or not exists (select 1 from public.accounting_events where event_key = 'phase10:expense:' || p_key)
    then raise exception 'ACCOUNTING_KEY_CONFLICT'; end if;
    return p_key;
  end if;
  insert into public.accounting_events(event_key, kind, amount, expense_id, recognized_at)
  values ('phase10:expense:' || p_key, 'OPERATING_EXPENSE', p_amount, p_key, recognized);
  perform coffee_private.phase9_audit(actor.id, 'EXPENSE_RECOGNIZED', 'expenses', p_key,
    jsonb_build_object('amount', p_amount, 'businessDay', p_day));
  return p_key;
end
$$;

-- A cash disbursement records money already paid. It does not recognize expense or move stock.
create function public.phase10_pay_document(
  p_key uuid, p_kind text, p_code text, p_amount bigint
) returns text language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles := coffee_private.phase9_actor(array['ADMIN', 'ACCOUNTANT']);
  existing public.cash_vouchers;
  voucher text := 'PC-A-' || upper(replace(p_key::text, '-', ''));
  document_id uuid;
  document_total bigint;
  already_paid numeric;
begin
  p_code := btrim(p_code);
  if p_key is null or p_code is null or length(p_code) not between 1 and 100 or p_amount is null or p_amount <= 0
    or p_kind is null or p_kind not in ('SUPPLIER_PAYMENT', 'OPERATING_PAYMENT')
  then raise exception 'INVALID_ACCOUNTING_INPUT'; end if;
  if p_kind = 'SUPPLIER_PAYMENT' then
    select id, total into document_id, document_total from public.purchase_receipts
      where code = p_code and status = 'POSTED' for update;
  else
    if p_code !~* '^CP-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then raise exception 'INVALID_ACCOUNTING_INPUT'; end if;
    select id, amount into document_id, document_total from public.expenses
      where id = substring(p_code from 4)::uuid for update;
  end if;
  if not found then raise exception 'ACCOUNTING_DOCUMENT_NOT_FOUND'; end if;

  select * into existing from public.cash_vouchers where code = voucher;
  if found then
    if (existing.category, coalesce(existing.receipt_id, existing.expense_id), existing.amount, existing.actor_id)
      is distinct from (p_kind, document_id, p_amount, actor.id) then raise exception 'ACCOUNTING_KEY_CONFLICT'; end if;
    return voucher;
  end if;
  select coalesce(sum(amount), 0) into already_paid from public.cash_vouchers
    where (receipt_id = document_id and p_kind = 'SUPPLIER_PAYMENT')
       or (expense_id = document_id and p_kind = 'OPERATING_PAYMENT');
  if already_paid + p_amount > document_total then raise exception 'DISBURSEMENT_LIMIT'; end if;

  insert into public.cash_vouchers(code, direction, category, amount, receipt_id, expense_id, actor_id, posted_at)
  values (voucher, 'OUT', p_kind, p_amount,
    case when p_kind = 'SUPPLIER_PAYMENT' then document_id end,
    case when p_kind = 'OPERATING_PAYMENT' then document_id end, actor.id, clock_timestamp())
  on conflict (code) do nothing;
  if not found then raise exception 'ACCOUNTING_KEY_CONFLICT'; end if;
  perform coffee_private.phase9_audit(actor.id, 'CASH_DISBURSED', 'cash_vouchers',
    (select id from public.cash_vouchers where code = voucher),
    jsonb_build_object('code', voucher, 'documentId', document_id, 'category', p_kind, 'amount', p_amount));
  return voucher;
end
$$;

revoke all on function public.phase10_record_expense(uuid,text,bigint,date,text),
  public.phase10_pay_document(uuid,text,text,bigint) from public, anon, authenticated, service_role;
grant execute on function public.phase10_record_expense(uuid,text,bigint,date,text),
  public.phase10_pay_document(uuid,text,text,bigint) to authenticated;

-- Disjoint money and operating ledgers. Each row keeps its originating document.
create function coffee_private.phase10_cash_rows(p_start timestamptz, p_end timestamptz, p_demo boolean)
returns table(id uuid, kind text, at timestamptz, amount bigint, code text, order_id uuid, related_code text, direction text)
language sql stable set search_path = '' as $$
  select v.id, case when v.payment_id is not null and v.direction = 'IN' then 'CUSTOMER_COLLECTION'
      when v.payment_id is not null then 'CUSTOMER_REFUND'
      when v.receipt_id is not null then 'SUPPLIER_PAYMENT'
      when v.expense_id is not null then 'OPERATING_PAYMENT'
      else 'OTHER_CASH' end, coalesce(p.confirmed_at, v.posted_at), v.amount, v.code, p.order_id,
    coalesce(p.reference, r.code, case when v.expense_id is not null then 'CP-' || v.expense_id end), v.direction
  from public.cash_vouchers v
  left join public.payments p on p.id = v.payment_id
  left join public.purchase_receipts r on r.id = v.receipt_id
  where coalesce(p.confirmed_at, v.posted_at) >= p_start and coalesce(p.confirmed_at, v.posted_at) < p_end
    and (coalesce(p.simulated, false) or v.category in ('DEMO_COLLECTION', 'DEMO_REFUND')) = p_demo
$$;

create function public.phase10_accounting_read(
  p_section text, p_from date, p_to date, p_mode text, p_page integer, p_id uuid
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.active_employee_role();
  today date := (statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
  start_day date := coalesce(p_from, date_trunc('month', today::timestamp)::date);
  end_day date := coalesce(p_to, today);
  start_time timestamptz;
  end_time timestamptz;
  demo boolean := p_mode = 'demo';
  report boolean := p_section in ('revenue', 'cost-of-goods', 'profit');
  page_size integer := case when p_page = 0 then 10000 else 30 end;
  page_offset integer;
  result jsonb;
begin
  if employee_role is null or (
    case
      when p_section = 'invoices' then employee_role not in ('ADMIN', 'MANAGER', 'CASHIER', 'ACCOUNTANT')
      when p_section in ('expenses', 'cash-receipts', 'cash-payments') then employee_role not in ('ADMIN', 'ACCOUNTANT')
      when report then employee_role not in ('ADMIN', 'MANAGER', 'ACCOUNTANT')
      else true
    end
  ) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_mode is null or p_mode not in ('actual', 'demo') or p_page is null or p_page not between 0 and 10000
    or (p_page = 0 and not report)
    or start_day < date '2000-01-01' or end_day > date '2099-12-31'
    or end_day < start_day or end_day - start_day > 365
    or (p_id is not null and p_section <> 'invoices')
  then raise exception 'INVALID_ACCOUNTING_INPUT'; end if;

  if p_id is not null then
    select jsonb_build_object('invoice', coffee_private.phase8_invoice(i.order_id),
      'lines', coffee_private.phase6_order_result(i.order_id)->'lines', 'orderCode', o.code,
      'simulated', exists (select 1 from public.payments p where p.order_id = i.order_id
        and p.kind = 'CHARGE' and p.status = 'CONFIRMED' and p.simulated),
      'adjustments', coalesce((select jsonb_agg(jsonb_build_object(
        'code', 'DC-' || p.reference, 'at', a.issued_at, 'amount', a.amount::text,
        'reason', a.reason, 'voucher', v.code) order by a.issued_at, a.id)
        from public.invoice_adjustments a join public.payments p on p.id = a.payment_id
        left join public.cash_vouchers v on v.payment_id = a.payment_id where a.invoice_id = i.id), '[]'::jsonb))
    into result from public.invoices i join public.orders o on o.id = i.order_id where i.id = p_id;
    return result;
  end if;

  start_time := start_day::timestamp at time zone 'Asia/Ho_Chi_Minh';
  end_time := (end_day+1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  page_offset := greatest(p_page-1, 0)*30;

  with cash as materialized (
    select * from coffee_private.phase10_cash_rows(start_time, end_time, demo)
    where report or p_section in ('cash-receipts', 'cash-payments')
  ), events as materialized (
    select e.id, e.kind, e.recognized_at at, e.amount,
      coalesce('DC-' || p.reference, 'CP-' || e.expense_id, i.code, o.code) code,
      o.id order_id, i.id invoice_id,
      case when e.kind = 'REVENUE_ADJUSTMENT' then v.code
        when e.kind in ('COGS', 'WASTE') then (select string_agg(m.event_key, ', ' order by m.event_key)
          from public.stock_movements m where m.order_id = o.id and m.type = 'OUT') end related_code,
      x.category, x.description
    from public.accounting_events e
    left join public.invoice_adjustments a on a.id = e.adjustment_id
    left join public.payments p on p.id = a.payment_id
    left join public.cash_vouchers v on v.payment_id = a.payment_id
    left join public.invoices adjusted on adjusted.id = a.invoice_id
    left join public.orders o on o.id = coalesce(e.order_id, adjusted.order_id)
    left join public.invoices i on i.order_id = o.id
    left join public.expenses x on x.id = e.expense_id
    where report and e.recognized_at >= start_time and e.recognized_at < end_time
      and exists (select 1 from public.payments ch where ch.order_id = o.id
        and ch.kind = 'CHARGE' and ch.status = 'CONFIRMED' and ch.simulated) = demo
  ), totals as (
    select coalesce(sum(amount) filter (where kind = 'REVENUE'), 0) revenue,
      coalesce(sum(amount) filter (where kind = 'REVENUE_ADJUSTMENT'), 0) adjustments,
      coalesce(sum(amount) filter (where kind = 'COGS'), 0) cogs,
      coalesce(sum(amount) filter (where kind = 'OPERATING_EXPENSE'), 0) expenses,
      coalesce(sum(amount) filter (where kind = 'WASTE'), 0) waste from events
  ), cash_totals as (
    select coalesce(sum(amount) filter (where kind = 'CUSTOMER_COLLECTION'), 0) collected,
      coalesce(sum(amount) filter (where kind = 'CUSTOMER_REFUND'), 0) refunded,
      coalesce(sum(amount) filter (where kind = 'SUPPLIER_PAYMENT'), 0) suppliers,
      coalesce(sum(amount) filter (where kind = 'OPERATING_PAYMENT'), 0) operating,
      coalesce(sum(amount) filter (where direction = 'IN' and kind = 'OTHER_CASH'), 0) other_in,
      coalesce(sum(amount) filter (where direction = 'OUT' and kind = 'OTHER_CASH'), 0) other_out
    from cash
  ), docs as (
    select c.id, c.kind, c.at, c.amount, c.code, o.code order_code, c.related_code,
      null::uuid invoice_id, null::text category, null::text description, c.direction
    from cash c left join public.orders o on o.id = c.order_id
    where (p_section = 'cash-receipts' and c.direction = 'IN')
      or (p_section = 'cash-payments' and c.direction = 'OUT') or p_section = 'profit'
    union all
    select e.id, e.kind, e.at, e.amount, e.code, o.code, e.related_code,
      e.invoice_id, e.category, e.description, null
    from events e left join public.orders o on o.id = e.order_id
    where p_section = 'profit'
      or (p_section = 'revenue' and e.kind in ('REVENUE', 'REVENUE_ADJUSTMENT'))
      or (p_section = 'cost-of-goods' and e.kind in ('COGS', 'WASTE'))
    union all
    select i.id, 'INVOICE', i.issued_at, i.total, i.code, o.code, null, i.id, null, null, null
    from public.invoices i join public.orders o on o.id = i.order_id
    where p_section = 'invoices' and i.issued_at >= start_time and i.issued_at < end_time
      and exists (select 1 from public.payments ch where ch.order_id = o.id
        and ch.kind = 'CHARGE' and ch.status = 'CONFIRMED' and ch.simulated) = demo
    union all
    select x.id, 'OPERATING_EXPENSE', x.recognized_at, x.amount, 'CP-' || x.id, null, null,
      null, x.category, x.description, null
    from public.expenses x
    where p_section = 'expenses' and x.recognized_at >= start_time and x.recognized_at < end_time and not demo
  ), page as (
    select * from docs order by at desc, id desc limit page_size+1 offset page_offset
  )
  select jsonb_build_object('from', start_day, 'to', end_day, 'mode', p_mode,
    'hasMore', (select count(*) > page_size from page),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'at', at,
      'amount', amount::text, 'code', code, 'orderCode', order_code, 'relatedCode', related_code,
      'invoiceId', invoice_id, 'category', category, 'description', description, 'direction', direction)
      order by at desc, id desc) from (select * from page order by at desc, id desc limit page_size) visible), '[]'::jsonb),
    'summary', case when report then jsonb_build_object(
      'revenue', revenue::text, 'adjustments', adjustments::text, 'netRevenue', (revenue-adjustments)::text,
      'cogs', cogs::text, 'grossProfit', (revenue-adjustments-cogs)::text, 'expenses', expenses::text,
      'waste', waste::text, 'profit', (revenue-adjustments-cogs-expenses-waste)::text,
      'collected', collected::text, 'refunded', refunded::text, 'netCollections', (collected-refunded)::text,
      'supplierPayments', suppliers::text, 'operatingPayments', operating::text,
      'otherIn', other_in::text, 'otherOut', other_out::text,
      'netCash', (collected+other_in-refunded-suppliers-operating-other_out)::text) end)
  into result from totals cross join cash_totals;
  return result;
end
$$;

revoke all on function coffee_private.phase10_cash_rows(timestamptz,timestamptz,boolean),
  public.phase10_accounting_read(text,date,date,text,integer,uuid) from public, anon, authenticated, service_role;
grant execute on function public.phase10_accounting_read(text,date,date,text,integer,uuid) to authenticated;
