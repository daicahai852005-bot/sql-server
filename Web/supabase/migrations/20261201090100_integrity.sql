-- Guardrails, not full sales workflows. Only privileged backend can mutate in phase 2.
create function public.guard_payment() returns trigger language plpgsql set search_path='' as $$
declare original public.payments%rowtype; order_total bigint; charged numeric; refunded numeric;
begin
 if tg_op='UPDATE' then
  if old.status='CONFIRMED' then raise exception 'Confirmed payment is immutable'; end if;
  if new.order_id<>old.order_id or new.kind<>old.kind or new.amount<>old.amount or new.reference<>old.reference or new.original_payment_id is distinct from old.original_payment_id then raise exception 'Payment identity is immutable'; end if;
 end if;
 select total into order_total from public.orders where id=new.order_id for update;
 if new.kind='REFUND' then
  select * into original from public.payments where id=new.original_payment_id;
  if not found or original.order_id<>new.order_id or original.kind<>'CHARGE' or original.status<>'CONFIRMED' then raise exception 'Refund needs confirmed charge of same order'; end if;
  select coalesce(sum(amount),0) into refunded from public.payments where original_payment_id=new.original_payment_id and status='CONFIRMED' and id<>new.id;
  if new.status='CONFIRMED' and refunded+new.amount>original.amount then raise exception 'Refund exceeds charge'; end if;
 else
  select coalesce(sum(amount),0) into charged from public.payments where order_id=new.order_id and kind='CHARGE' and status='CONFIRMED' and id<>new.id;
  if new.status='CONFIRMED' and charged+new.amount>order_total then raise exception 'Charge exceeds order total'; end if;
 end if;
 return new;
end $$;
create trigger payment_guard before insert or update on public.payments for each row execute function public.guard_payment();
create function public.guard_invoice() returns trigger language plpgsql set search_path='' as $$
declare o public.orders%rowtype;
begin
 select * into o from public.orders where id=new.order_id for update;
 if not found or o.status<>'COMPLETED' or new.total<>o.total then raise exception 'Invoice requires completed order and matching total'; end if;
 return new;
end $$;
create trigger invoice_guard before insert on public.invoices for each row execute function public.guard_invoice();
create function public.guard_adjustment() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.invoices i join public.payments p on p.order_id=i.order_id where i.id=new.invoice_id and p.id=new.payment_id and p.kind='REFUND' and p.status='CONFIRMED' and p.amount=new.amount) then raise exception 'Adjustment must match confirmed refund'; end if;
 return new;
end $$;
create trigger adjustment_guard before insert on public.invoice_adjustments for each row execute function public.guard_adjustment();
create function public.guard_voucher() returns trigger language plpgsql set search_path='' as $$
begin
 if new.payment_id is not null and not exists(select 1 from public.payments p where p.id=new.payment_id and p.status='CONFIRMED' and p.amount=new.amount and ((p.kind='CHARGE' and new.direction='IN') or (p.kind='REFUND' and new.direction='OUT'))) then raise exception 'Voucher must match confirmed payment'; end if;
 return new;
end $$;
create trigger voucher_guard before insert on public.cash_vouchers for each row execute function public.guard_voucher();
create function public.prevent_mutation() returns trigger language plpgsql set search_path='' as $$ begin raise exception 'Posted record is immutable; use adjustment'; end $$;
do $$ declare t text; begin
 foreach t in array array['invoices','invoice_adjustments','stock_movements','cash_vouchers','accounting_events','audit_logs'] loop
 execute format('create trigger immutable_record before update or delete on public.%I for each row execute function public.prevent_mutation()',t);
 end loop;
end $$;
create function public.guard_payment_delete() returns trigger language plpgsql set search_path='' as $$ begin if old.status='CONFIRMED' then raise exception 'Confirmed payment is immutable'; end if; return old; end $$;
create trigger payment_delete_guard before delete on public.payments for each row execute function public.guard_payment_delete();
revoke all on function public.guard_payment(), public.guard_invoice(), public.guard_adjustment(), public.guard_voucher(), public.prevent_mutation(), public.guard_payment_delete() from public, anon, authenticated;
create function public.guard_closed_order() returns trigger language plpgsql set search_path='' as $$
begin
 if old.status in ('COMPLETED','CANCELLED') then raise exception 'Closed order is immutable'; end if;
 if tg_op='DELETE' then raise exception 'Orders are retained; cancel instead'; end if;
 return new;
end $$;
create trigger closed_order_guard before update or delete on public.orders for each row execute function public.guard_closed_order();
create function public.guard_order_line() returns trigger language plpgsql set search_path='' as $$
declare o_id uuid; line_id uuid; order_status text;
begin
 if tg_table_name='order_items' then
  if tg_op='DELETE' then o_id=old.order_id; else o_id=new.order_id; end if;
  if tg_op='UPDATE' and new.order_id<>old.order_id then raise exception 'Cannot move order item'; end if;
 else
  if tg_op='DELETE' then line_id=old.order_item_id; else line_id=new.order_item_id; end if;
  if tg_op='UPDATE' and new.order_item_id<>old.order_item_id then raise exception 'Cannot move order snapshot'; end if;
  select order_id into o_id from public.order_items where id=line_id;
 end if;
 select status into order_status from public.orders where id=o_id for update;
 if order_status is distinct from 'PENDING' then raise exception 'Order lines frozen after acceptance'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
create trigger order_line_guard before insert or update or delete on public.order_items for each row execute function public.guard_order_line();
create trigger topping_snapshot_guard before insert or update or delete on public.order_item_toppings for each row execute function public.guard_order_line();
create trigger recipe_snapshot_guard before insert or update or delete on public.order_recipe_snapshots for each row execute function public.guard_order_line();
create function public.guard_accounting_event() returns trigger language plpgsql set search_path='' as $$
declare o public.orders%rowtype; expected bigint;
begin
 if new.order_id is not null then
  select * into o from public.orders where id=new.order_id for update;
  if new.kind='REVENUE' then
   if o.status<>'COMPLETED' or new.amount<>o.total or not exists(select 1 from public.invoices where order_id=o.id) then raise exception 'Revenue requires completed invoiced order'; end if;
  else
   select coalesce(sum(value),0) into expected from public.stock_movements where order_id=o.id and type='OUT';
   if new.amount<>expected or (new.kind='COGS' and o.status<>'COMPLETED') or (new.kind='WASTE' and o.status<>'CANCELLED') then raise exception 'Cost must match actual stock issue and order status'; end if;
  end if;
 elsif new.expense_id is not null then
  select amount into expected from public.expenses where id=new.expense_id;
  if new.amount is distinct from expected then raise exception 'Expense amount mismatch'; end if;
 else
  select amount into expected from public.invoice_adjustments where id=new.adjustment_id;
  if new.amount is distinct from expected then raise exception 'Revenue adjustment amount mismatch'; end if;
 end if;
 return new;
end $$;
create trigger accounting_event_guard before insert on public.accounting_events for each row execute function public.guard_accounting_event();
revoke all on function public.guard_closed_order(), public.guard_order_line(), public.guard_accounting_event() from public, anon, authenticated;
