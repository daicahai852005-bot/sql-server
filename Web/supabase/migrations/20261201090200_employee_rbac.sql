-- Employee roles come from the current profile, independently of JWT metadata.
create schema coffee_private;
revoke all on schema coffee_private from public, anon, authenticated;

create function coffee_private.active_employee_role() returns text
language sql stable security definer set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.active
    and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false'
$$;

revoke all on function coffee_private.active_employee_role() from public, anon, authenticated;
grant usage on schema coffee_private to authenticated;
grant execute on function coffee_private.active_employee_role() to authenticated;

-- Existing profiles keep their current status. A new profile needs explicit activation.
alter table public.profiles alter column active set default false;

create function coffee_private.audit_employee_access() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), 'EMPLOYEE_PROFILE_CREATED', 'profiles', new.id,
            jsonb_build_object('role', new.role, 'active', new.active));
  elsif (old.role, old.active) is distinct from (new.role, new.active) then
    insert into public.audit_logs (actor_id, action, entity, entity_id, metadata)
    values (auth.uid(), 'EMPLOYEE_ACCESS_CHANGED', 'profiles', new.id,
            jsonb_build_object('old_role', old.role, 'old_active', old.active,
                               'role', new.role, 'active', new.active));
  end if;
  return new;
end
$$;

revoke all on function coffee_private.audit_employee_access() from public, anon, authenticated;
create trigger audit_employee_access
after insert or update of role, active on public.profiles
for each row execute function coffee_private.audit_employee_access();

-- Data API clients may only read. Writes will need purpose-built server workflows.
-- Phase 2 already revoked anon/authenticated grants and enabled RLS on these tables.
grant select (id, full_name, role, active) on public.profiles to authenticated;
create policy employee_profiles_read on public.profiles for select to authenticated
using (
  (select coffee_private.active_employee_role()) = 'ADMIN'
  or (active and id = (select auth.uid()) and (select coffee_private.active_employee_role()) is not null)
);

grant select on public.dining_tables to authenticated;
create policy employee_dining_tables_read on public.dining_tables for select to authenticated
using (
  (select coffee_private.active_employee_role()) = 'MANAGER'
  or (active and (select coffee_private.active_employee_role()) in ('STAFF', 'CASHIER'))
);

grant select (id, table_id, expires_at, closed_at, created_at, updated_at)
on public.table_sessions to authenticated;
create policy manager_table_sessions_read on public.table_sessions for select to authenticated
using ((select coffee_private.active_employee_role()) = 'MANAGER');

grant select on public.categories, public.products, public.product_variants,
  public.toppings, public.product_toppings to authenticated;

create policy employee_categories_read on public.categories for select to authenticated
using (
  (select coffee_private.active_employee_role()) in ('MANAGER', 'WAREHOUSE')
  or (active and (select coffee_private.active_employee_role()) in ('STAFF', 'CASHIER'))
);
create policy employee_products_read on public.products for select to authenticated
using (
  (select coffee_private.active_employee_role()) in ('MANAGER', 'WAREHOUSE')
  or (active and exists (select 1 from public.categories c where c.id = category_id))
);
create policy employee_variants_read on public.product_variants for select to authenticated
using (
  (select coffee_private.active_employee_role()) in ('MANAGER', 'WAREHOUSE')
  or (active and exists (select 1 from public.products p where p.id = product_id))
);
create policy employee_toppings_read on public.toppings for select to authenticated
using (
  (select coffee_private.active_employee_role()) in ('MANAGER', 'WAREHOUSE')
  or (active and (select coffee_private.active_employee_role()) in ('STAFF', 'CASHIER'))
);
create policy employee_product_toppings_read on public.product_toppings for select to authenticated
using (
  exists (select 1 from public.products p where p.id = product_id)
  and exists (select 1 from public.toppings t where t.id = topping_id)
);

grant select (id, code, table_id, actor_id, source, status, total, completed_at, created_at, updated_at)
on public.orders to authenticated;
create policy employee_orders_read on public.orders for select to authenticated
using (
  (select coffee_private.active_employee_role()) in ('MANAGER', 'CASHIER')
  or ((select coffee_private.active_employee_role()) = 'STAFF'
      and (status in ('PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED')
           or (source = 'POS' and actor_id = (select auth.uid()))))
  or ((select coffee_private.active_employee_role()) = 'ACCOUNTANT' and status = 'COMPLETED')
);

grant select on public.order_items, public.order_item_toppings to authenticated;
create policy employee_order_items_read on public.order_items for select to authenticated
using (exists (select 1 from public.orders o where o.id = order_id));
create policy employee_order_toppings_read on public.order_item_toppings for select to authenticated
using (exists (select 1 from public.order_items i where i.id = order_item_id));

grant select on public.purchase_receipts, public.purchase_items to authenticated;
create policy employee_purchases_read on public.purchase_receipts for select to authenticated
using (
  (select coffee_private.active_employee_role()) = 'WAREHOUSE'
  or ((select coffee_private.active_employee_role()) = 'ACCOUNTANT' and status = 'POSTED')
);
create policy employee_purchase_items_read on public.purchase_items for select to authenticated
using (exists (select 1 from public.purchase_receipts r where r.id = receipt_id));

do $$
declare
  policy_group record;
  table_name text;
begin
  for policy_group in
    select * from (values
      (array['suppliers', 'ingredients', 'stock_movements', 'reservations', 'order_recipe_snapshots'],
       array['WAREHOUSE']),
      (array['recipes', 'recipe_items', 'topping_recipe_items'], array['MANAGER', 'WAREHOUSE']),
      (array['payments', 'invoices', 'invoice_adjustments'], array['MANAGER', 'CASHIER', 'ACCOUNTANT']),
      (array['expenses', 'cash_vouchers', 'accounting_events'], array['MANAGER', 'ACCOUNTANT']),
      (array['audit_logs'], array['ADMIN'])
    ) as groups(tables, roles)
  loop
    foreach table_name in array policy_group.tables loop
      execute format('grant select on public.%I to authenticated', table_name);
      execute format(
        'create policy employee_domain_read on public.%I for select to authenticated
         using ((select coffee_private.active_employee_role()) = any (%L::text[]))',
        table_name, policy_group.roles
      );
    end loop;
  end loop;
end
$$;
