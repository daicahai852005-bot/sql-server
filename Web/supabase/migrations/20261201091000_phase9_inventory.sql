-- Adopt existing drafts. Historic posted documents keep their values and links.
alter table public.purchase_receipts
  add column draft_revision integer check (draft_revision > 0),
  add column posted_by uuid references public.profiles,
  add column supplier_name_snapshot text;
alter table public.purchase_items add column ingredient_name_snapshot text;
update public.purchase_receipts set draft_revision = 1 where status = 'DRAFT';

create index phase9_stock_history on public.stock_movements(posted_at desc, id desc);
create index phase9_held_ingredient on public.reservations(ingredient_id) where status = 'HELD';
create index phase9_stock_count_audit on public.audit_logs(entity_id) where action = 'STOCK_COUNT_ADJUSTED';

create function coffee_private.phase9_guard_purchase() returns trigger
language plpgsql set search_path = '' as $$
declare receipt public.purchase_receipts;
begin
  if tg_table_name = 'purchase_receipts' then
    if old.status <> 'DRAFT' then raise exception 'POSTED_DOCUMENT_IMMUTABLE'; end if;
  else
    select * into receipt from public.purchase_receipts
    where id = case when tg_op = 'INSERT' then new.receipt_id else old.receipt_id end for update;
    if (receipt.status <> 'DRAFT' and (tg_op <> 'INSERT' or receipt.draft_revision is not null))
      or (tg_op = 'UPDATE' and new.receipt_id <> old.receipt_id) then
      raise exception 'POSTED_DOCUMENT_IMMUTABLE';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

create trigger phase9_receipt_immutable before update or delete on public.purchase_receipts
for each row execute function coffee_private.phase9_guard_purchase();
create trigger phase9_purchase_line_immutable before insert or update or delete on public.purchase_items
for each row execute function coffee_private.phase9_guard_purchase();

create function coffee_private.phase9_actor(p_roles text[]) returns public.profiles
language plpgsql set search_path = '' as $$
declare actor public.profiles;
begin
  select * into actor from public.profiles
  where id = auth.uid() and active and role = any(p_roles)
    and coalesce(auth.jwt()->>'is_anonymous', 'false') = 'false' for share;
  if not found then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return actor;
end
$$;

create function coffee_private.phase9_audit(
  p_actor uuid, p_action text, p_entity text, p_id uuid, p_metadata jsonb
) returns void language sql set search_path = '' as $$
  insert into public.audit_logs(actor_id, action, entity, entity_id, metadata, created_at)
  values (p_actor, p_action, p_entity, p_id, p_metadata, clock_timestamp())
$$;

create function coffee_private.phase9_decimal(p_value text, p_integer integer, p_scale integer) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  if (p_value ~ format('^[0-9]{1,%s}(\.[0-9]{1,%s})?$', p_integer, p_scale)) is not true then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  return p_value::numeric;
end
$$;

create function coffee_private.phase9_save_reference(p_kind text, p_row jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (p_row->>'id')::uuid;
  item_code text := upper(btrim(p_row->>'code'));
  item_name text := btrim(p_row->>'name');
  is_active boolean := (p_row->>'active')::boolean;
  item_unit text := p_row->>'unit';
  item_phone text := nullif(btrim(p_row->>'phone'), '');
  item_address text := nullif(btrim(p_row->>'address'), '');
  threshold numeric;
  old_ingredient public.ingredients;
  old_supplier public.suppliers;
begin
  if (item_name <> '' and length(item_name) <= 100 and is_active is not null) is not true
    or (target is null and (item_code ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$') is not true) then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;

  if p_kind = 'supplier' then
    if length(item_phone) > 40 or length(item_address) > 250 then
      raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
    end if;
    if target is null then
      insert into public.suppliers(code, name, active, phone, address)
      values (item_code, item_name, is_active, item_phone, item_address) returning id into target;
    else
      select * into old_supplier from public.suppliers where id = target for update;
      if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
      update public.suppliers set name = item_name, active = is_active, phone = item_phone, address = item_address
      where id = target;
    end if;
    perform coffee_private.phase9_audit(p_actor, 'SUPPLIER_SAVED', 'suppliers', target,
      jsonb_build_object('previousActive', old_supplier.active, 'active', is_active));
  else
    threshold := coffee_private.phase9_decimal(p_row->>'reorderLevel', 12, 6);
    if target is null then
      if (item_unit in ('g', 'ml', 'piece')) is not true then
        raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
      end if;
      insert into public.ingredients(code, name, unit, active, reorder_level)
      values (item_code, item_name, item_unit, is_active, threshold) returning id into target;
    else
      select * into old_ingredient from public.ingredients where id = target for update;
      if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
      if old_ingredient.active and not is_active and (old_ingredient.reserved > 0 or exists (
        select 1 from public.recipe_items ri join public.recipes r on r.id = ri.recipe_id
        where ri.ingredient_id = target and r.active
      ) or exists (
        select 1 from public.topping_recipe_items ri join public.toppings t on t.id = ri.topping_id
        where ri.ingredient_id = target and t.active
      )) then raise exception 'INGREDIENT_IN_USE'; end if;
      update public.ingredients set name = item_name, active = is_active, reorder_level = threshold where id = target;
    end if;
    perform coffee_private.phase9_audit(p_actor, 'INGREDIENT_SAVED', 'ingredients', target,
      jsonb_build_object('previousActive', old_ingredient.active, 'active', is_active,
        'previousReorderLevel', old_ingredient.reorder_level, 'reorderLevel', threshold));
  end if;
  return target;
end
$$;

-- Canonical base-unit rows for drafts and recipe revisions.
create function coffee_private.phase9_lines(p_items jsonb, p_purchase boolean) returns jsonb
language plpgsql set search_path = '' as $$
declare
  line jsonb;
  base_unit text;
  entered_unit text;
  factor integer;
  ingredient uuid;
  qty numeric;
  cost numeric;
  lines jsonb := '{}';
begin
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  -- Share locks protect ingredient activity and use the same ordering as stock writes.
  perform i.id from public.ingredients i where i.id in (
    select (value->>'ingredientId')::uuid from jsonb_array_elements(p_items)
  ) order by i.id for share;
  for line in select value from jsonb_array_elements(p_items) loop
    ingredient := (line->>'ingredientId')::uuid;
    select unit into base_unit from public.ingredients where id = ingredient and active;
    if not found then raise exception 'INGREDIENT_UNAVAILABLE'; end if;
    if lines ? ingredient::text then raise exception 'DUPLICATE_INGREDIENT'; end if;
    entered_unit := case when p_purchase then line->>'unit' else base_unit end;
    factor := case when entered_unit = base_unit then 1
      when (base_unit, entered_unit) in (('g', 'kg'), ('ml', 'l')) then 1000 end;
    qty := coffee_private.phase9_decimal(line->>'quantity', 12, 6) * factor;
    if qty is null or qty <= 0 or qty >= 1000000000000 then
      raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
    end if;
    cost := null;
    if p_purchase then
      cost := coffee_private.phase9_decimal(line->>'unitPrice', 12, case when factor = 1 then 8 else 5 end)
        * case when factor = 1 then 1 else 0.001 end;
    end if;
    lines := lines || jsonb_build_object(ingredient::text, jsonb_build_object('qty', qty, 'cost', cost));
  end loop;
  return lines;
end
$$;

create function coffee_private.phase9_topping_quantities(p_topping uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(ingredient_id::text, quantity), '{}'::jsonb)
  from public.topping_recipe_items where topping_id = p_topping
$$;

create function coffee_private.phase9_recipe_token(p_items jsonb) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_items::text, 'UTF8')), 'hex')
$$;

create function coffee_private.phase9_save_recipe(p_row jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (p_row->>'id')::uuid;
  variant uuid := (p_row->>'variantId')::uuid;
  kind text := p_row->>'kind';
  lines jsonb;
  previous jsonb;
  current_recipe uuid;
  new_recipe uuid;
  next_version integer;
begin
  -- Serialize editors without blocking checkout's foreign-key locks after it locks stock.
  if kind = 'topping' then
    perform id from public.toppings where id = target for no key update;
  elsif kind = 'product' then
    perform id from public.products where id = target for no key update;
  else
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
  lines := coffee_private.phase9_lines(p_row->'items', false);

  if kind = 'topping' then
    previous := coffee_private.phase9_topping_quantities(target);
    if coffee_private.phase9_recipe_token(previous) is distinct from p_row->>'expected' then
      raise exception 'INVENTORY_CHANGED';
    end if;
    delete from public.topping_recipe_items where topping_id = target;
    insert into public.topping_recipe_items(topping_id, ingredient_id, quantity)
    select target, key::uuid, (value->>'qty')::numeric from jsonb_each(lines);
    perform coffee_private.phase9_audit(p_actor, 'TOPPING_RECIPE_SAVED', 'toppings', target,
      jsonb_build_object('previous', previous, 'quantities', coffee_private.phase9_topping_quantities(target)));
    return target;
  end if;

  if variant is not null then
    perform id from public.product_variants where id = variant and product_id = target for share;
    if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
  end if;
  select id into current_recipe from public.recipes where product_id = target
    and variant_id is not distinct from variant and active;
  if coalesce(current_recipe::text, '') is distinct from p_row->>'expected' then raise exception 'INVENTORY_CHANGED'; end if;
  if exists (select 1 from coffee_private.recipe_customizations
    where recipe_id = current_recipe and not (lines ? ingredient_id::text)
  ) then raise exception 'RECIPE_CHOICE_INGREDIENT_REQUIRED'; end if;

  select coalesce(max(version), 0) + 1 into next_version from public.recipes
  where product_id = target and variant_id is not distinct from variant;
  update public.recipes set active = false where id = current_recipe;
  insert into public.recipes(product_id, variant_id, version) values (target, variant, next_version)
  returning id into new_recipe;
  insert into public.recipe_items(recipe_id, ingredient_id, quantity)
  select new_recipe, key::uuid, (value->>'qty')::numeric from jsonb_each(lines);
  insert into coffee_private.recipe_customizations(recipe_id, ingredient_id, kind, choice, quantity)
  select new_recipe, c.ingredient_id, c.kind, c.choice, round(c.quantity * n.quantity / o.quantity, 6)
  from coffee_private.recipe_customizations c
  join public.recipe_items o on o.recipe_id = c.recipe_id and o.ingredient_id = c.ingredient_id
  join public.recipe_items n on n.recipe_id = new_recipe and n.ingredient_id = c.ingredient_id
  where c.recipe_id = current_recipe;
  if not coffee_private.recipe_ready(target, variant) then raise exception 'RECIPE_NOT_READY'; end if;
  perform coffee_private.phase9_audit(p_actor, 'PRODUCT_RECIPE_VERSIONED', 'recipes', new_recipe,
    jsonb_build_object('previousRecipeId', current_recipe, 'productId', target, 'variantId', variant, 'version', next_version));
  return new_recipe;
end
$$;

create function coffee_private.phase9_save_purchase(p_row jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (p_row->>'id')::uuid;
  supplier uuid := (p_row->>'supplierId')::uuid;
  expected integer := (p_row->>'revision')::integer;
  receipt public.purchase_receipts;
  lines jsonb;
  previous jsonb;
  purchase_total bigint;
  created boolean := false;
begin
  if target is null or expected is null or expected < 0 then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  select * into receipt from public.purchase_receipts where id = target for update;
  if not found then
    if expected <> 0 then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
    perform id from public.suppliers where id = supplier and active for share;
    if not found then raise exception 'SUPPLIER_UNAVAILABLE'; end if;
    insert into public.purchase_receipts(id, code, supplier_id, total, actor_id, draft_revision)
    values (target, 'PN-' || upper(replace(target::text, '-', '')), supplier, 0, p_actor, 1)
    on conflict (id) do nothing returning * into receipt;
    created := found;
    if not created then select * into strict receipt from public.purchase_receipts where id = target for update; end if;
  end if;

  if receipt.draft_revision is null or (expected = 0 and receipt.actor_id is distinct from p_actor) then
    raise exception 'INVENTORY_CHANGED';
  end if;
  lines := coffee_private.phase9_lines(p_row->'items', true);
  select coalesce(jsonb_object_agg(ingredient_id::text, jsonb_build_object('qty', qty, 'cost', unit_cost)), '{}')
    into previous from public.purchase_items where receipt_id = target;
  if not created and receipt.status <> 'CANCELLED' and receipt.supplier_id = supplier and previous = lines
    and receipt.draft_revision in (expected, expected + 1) then return target; end if;
  if receipt.status <> 'DRAFT' or (not created and (expected = 0 or receipt.draft_revision <> expected)) then
    raise exception 'INVENTORY_CHANGED';
  end if;
  perform id from public.suppliers where id = supplier and active for share;
  if not found then raise exception 'SUPPLIER_UNAVAILABLE'; end if;

  delete from public.purchase_items where receipt_id = target;
  insert into public.purchase_items(receipt_id, ingredient_id, qty, unit_cost)
  select target, key::uuid, (value->>'qty')::numeric, (value->>'cost')::numeric from jsonb_each(lines);
  select sum(line_total)::bigint into purchase_total from public.purchase_items where receipt_id = target;
  update public.purchase_receipts set supplier_id = supplier, total = purchase_total,
    draft_revision = case when created then 1 else draft_revision + 1 end
  where id = target;
  perform coffee_private.phase9_audit(p_actor, 'PURCHASE_DRAFT_SAVED', 'purchase_receipts', target,
    jsonb_build_object('revision', case when created then 1 else expected + 1 end, 'total', purchase_total));
  return target;
end
$$;

create function coffee_private.phase9_finish_purchase(p_action text, p_row jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (p_row->>'id')::uuid;
  expected integer := (p_row->>'revision')::integer;
  receipt public.purchase_receipts;
  posted_time timestamptz;
  supplier_name text;
begin
  select * into receipt from public.purchase_receipts where id = target for update;
  if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
  if receipt.draft_revision is null or expected is distinct from receipt.draft_revision then
    raise exception 'INVENTORY_CHANGED';
  end if;
  if (p_action, receipt.status) in (('postPurchase', 'POSTED'), ('cancelPurchase', 'CANCELLED')) then return target; end if;
  if receipt.status <> 'DRAFT' then raise exception 'INVENTORY_CHANGED'; end if;

  if p_action = 'cancelPurchase' then
    update public.purchase_receipts set status = 'CANCELLED' where id = target;
    perform coffee_private.phase9_audit(p_actor, 'PURCHASE_DRAFT_CANCELLED', 'purchase_receipts', target, '{}');
    return target;
  end if;

  select name into supplier_name from public.suppliers where id = receipt.supplier_id and active for share;
  if not found then raise exception 'SUPPLIER_UNAVAILABLE'; end if;
  perform i.id from public.ingredients i join public.purchase_items line on line.ingredient_id = i.id
  where line.receipt_id = target order by i.id for update of i;
  if not found or not exists (
    select 1 from public.purchase_items where receipt_id = target
    having sum(line_total) = receipt.total
  ) then raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023'; end if;
  if exists (select 1 from public.purchase_items p join public.ingredients i on i.id = p.ingredient_id
    where p.receipt_id = target and not i.active) then raise exception 'INGREDIENT_UNAVAILABLE'; end if;

  posted_time := clock_timestamp();
  insert into public.stock_movements(ingredient_id, type, qty_signed, unit_cost_snapshot, receipt_id, event_key, posted_at, actor_id)
  select ingredient_id, 'IN', qty, unit_cost, target,
    'phase9:purchase:' || target || ':' || ingredient_id, posted_time, p_actor
  from public.purchase_items where receipt_id = target order by ingredient_id;
  update public.ingredients i set on_hand = i.on_hand + p.qty,
    avg_cost = (i.on_hand * i.avg_cost + p.line_total) / (i.on_hand + p.qty)
  from public.purchase_items p where p.receipt_id = target and p.ingredient_id = i.id;
  update public.purchase_items p set ingredient_name_snapshot = i.name
  from public.ingredients i where p.receipt_id = target and p.ingredient_id = i.id;
  update public.purchase_receipts set status = 'POSTED', posted_at = posted_time, posted_by = p_actor,
    supplier_name_snapshot = supplier_name where id = target;
  perform coffee_private.phase9_audit(p_actor, 'PURCHASE_POSTED', 'purchase_receipts', target,
    jsonb_build_object('total', receipt.total, 'revision', expected));
  return target;
end
$$;

create function coffee_private.phase9_adjust_stock(p_row jsonb, p_actor uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  target uuid := (p_row->>'id')::uuid;
  request_key text := 'phase9:count:' || (p_row->>'key')::uuid;
  reason text := btrim(p_row->>'reason');
  counted numeric := coffee_private.phase9_decimal(p_row->>'counted', 12, 6);
  expected numeric := coffee_private.phase9_decimal(p_row->>'expected', 12, 6);
  correction uuid := (p_row->>'correctionId')::uuid;
  ingredient public.ingredients;
  movement public.stock_movements;
  count_metadata jsonb;
begin
  if request_key is null or (length(reason) between 1 and 250) is not true then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  select * into ingredient from public.ingredients where id = target for update;
  if not found then raise exception 'INVENTORY_NOT_FOUND' using errcode = 'P0002'; end if;
  count_metadata := jsonb_build_object('before', expected, 'after', counted, 'reason', reason, 'correctionId', correction);
  select * into movement from public.stock_movements where event_key = request_key;
  if found then
    if movement.actor_id = p_actor and movement.ingredient_id = target and exists (
      select 1 from public.audit_logs a where a.entity = 'stock_movements' and a.entity_id = movement.id
        and a.action = 'STOCK_COUNT_ADJUSTED' and a.metadata = count_metadata
    ) then return movement.id; end if;
    raise exception 'INVENTORY_CHANGED';
  end if;
  if ingredient.on_hand <> expected then raise exception 'INVENTORY_CHANGED'; end if;
  if counted < greatest(ingredient.reserved, coalesce((
    select sum(qty) from public.reservations where ingredient_id = target and status = 'HELD'
  ), 0)) then raise exception 'STOCK_BELOW_RESERVED'; end if;
  if counted = ingredient.on_hand then raise exception 'STOCK_COUNT_UNCHANGED'; end if;
  if correction is not null and not exists (
    select 1 from public.stock_movements where id = correction and ingredient_id = target and type = 'ADJUSTMENT'
  ) then raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023'; end if;

  insert into public.stock_movements(ingredient_id, type, qty_signed, unit_cost_snapshot, event_key, actor_id, reason)
  values (target, 'ADJUSTMENT', counted - expected, ingredient.avg_cost, request_key, p_actor, reason)
  returning * into movement;
  update public.ingredients set on_hand = counted where id = target;
  perform coffee_private.phase9_audit(p_actor, 'STOCK_COUNT_ADJUSTED', 'stock_movements', movement.id, count_metadata);
  return movement.id;
end
$$;

create function public.phase9_inventory_write(p_action text, p_row jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
begin
  actor := coffee_private.phase9_actor(case when p_action = 'recipe' then array['ADMIN', 'MANAGER', 'WAREHOUSE']
    else array['ADMIN', 'WAREHOUSE'] end);
  if jsonb_typeof(p_row) is distinct from 'object' or pg_column_size(p_row) > 24000 then
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  case p_action
    when 'supplier', 'ingredient' then return coffee_private.phase9_save_reference(p_action, p_row, actor.id);
    when 'recipe' then return coffee_private.phase9_save_recipe(p_row, actor.id);
    when 'savePurchase' then return coffee_private.phase9_save_purchase(p_row, actor.id);
    when 'postPurchase', 'cancelPurchase' then return coffee_private.phase9_finish_purchase(p_action, p_row, actor.id);
    when 'adjust' then return coffee_private.phase9_adjust_stock(p_row, actor.id);
    else raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end case;
end
$$;

create function coffee_private.phase9_ingredient_choices() returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'code', code, 'unit', unit, 'active', active)
    order by name, id), '[]'::jsonb) from public.ingredients
$$;

create function public.phase9_inventory_read(p_section text, p_id uuid, p_page integer, p_ingredient uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  employee_role text := coffee_private.active_employee_role();
  output jsonb;
  related jsonb;
  page_size constant integer := 30;
begin
  if (employee_role in ('ADMIN', 'MANAGER', 'WAREHOUSE') or
      (employee_role = 'ACCOUNTANT' and p_section = 'inventory-report')) is not true then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if (p_page between 1 and 10000) is not true then raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023'; end if;

  if p_section = 'suppliers' then
    select coalesce(jsonb_agg(to_jsonb(s) order by s.name, s.id), '[]') into output from public.suppliers s;
  elsif p_section = 'ingredients' then
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'code', code, 'name', name, 'unit', unit, 'active', active,
      'onHand', on_hand::text, 'reserved', reserved::text, 'available', (on_hand-reserved)::text,
      'avgCost', avg_cost::text, 'reorderLevel', reorder_level::text,
      'low', active and on_hand-reserved <= reorder_level) order by name, id), '[]') into output from public.ingredients;
  elsif p_section = 'inventory-report' then
    with movement as (
      select ingredient_id, sum(qty_signed) as net,
        sum(qty_signed) filter (where type = 'IN') as received,
        sum(-qty_signed) filter (where type = 'OUT') as issued,
        sum(qty_signed) filter (where type = 'ADJUSTMENT') as adjusted
      from public.stock_movements group by ingredient_id
    ), hold as (
      select ingredient_id, sum(qty) as qty from public.reservations where status = 'HELD' group by ingredient_id
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'code', i.code, 'name', i.name, 'unit', i.unit,
      'onHand', i.on_hand::text, 'reserved', i.reserved::text, 'available', (i.on_hand-i.reserved)::text,
      'ledger', coalesce(m.net, 0)::text, 'held', coalesce(h.qty, 0)::text, 'value', round(i.on_hand*i.avg_cost)::text,
      'received', coalesce(m.received, 0)::text, 'issued', coalesce(m.issued, 0)::text, 'adjusted', coalesce(m.adjusted, 0)::text,
      'difference', (i.on_hand-coalesce(m.net, 0))::text, 'reservedDifference', (i.reserved-coalesce(h.qty, 0))::text,
      'matched', i.on_hand = coalesce(m.net, 0) and i.reserved = coalesce(h.qty, 0)) order by i.name, i.id), '[]') into output
    from public.ingredients i left join movement m on m.ingredient_id = i.id left join hold h on h.ingredient_id = i.id;
  elsif p_section = 'recipes' then
    with targets as (
      select 'product'::text kind, p.id, p.name, s.id variant, s.name variant_name, r.id recipe, r.version
      from public.products p cross join lateral (
        select null::uuid id, null::text name union all
        select v.id, v.name from public.product_variants v where v.product_id = p.id
      ) s left join public.recipes r on p.id = r.product_id and r.variant_id is not distinct from s.id and r.active
      union all
      select 'topping', t.id, t.name, null, null, null, null from public.toppings t
    )
    select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'name', t.name, 'variantId', t.variant,
      'variant', t.variant_name, 'version', t.version, 'items', coalesce(items.list, '[]'::jsonb),
      'expected', case when t.kind = 'topping' then coffee_private.phase9_recipe_token(coffee_private.phase9_topping_quantities(t.id))
        else coalesce(t.recipe::text, '') end) order by t.kind, t.name, t.id, t.variant_name nulls first, t.variant), '[]') into output
    from targets t left join lateral (
      select jsonb_agg(jsonb_build_object('ingredientId', r.ingredient_id, 'quantity', r.quantity::text)
        order by r.ingredient_id) as list
      from (select ingredient_id, quantity from public.recipe_items where recipe_id = t.recipe
        union all select ingredient_id, quantity from public.topping_recipe_items where t.kind = 'topping' and topping_id = t.id) r
    ) items on true;
    return jsonb_build_object('rows', output, 'ingredients', coffee_private.phase9_ingredient_choices());
  elsif p_section = 'purchases' then
    select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'code', r.code, 'status', r.status,
      'supplierId', r.supplier_id, 'supplier', coalesce(r.supplier_name_snapshot, s.name), 'total', r.total::text,
      'postedAt', r.posted_at, 'revision', r.draft_revision, 'createdBy', creator.full_name, 'postedBy', poster.full_name,
      'items', case when r.id = p_id then coalesce((select jsonb_agg(jsonb_build_object('ingredientId', l.ingredient_id,
        'quantity', l.qty::text, 'unitPrice', l.unit_cost::text, 'lineTotal', l.line_total::text, 'name', l.ingredient_name_snapshot)
        order by l.ingredient_id) from public.purchase_items l where l.receipt_id = r.id), '[]'::jsonb) end
      ) order by r.status = 'DRAFT' desc, r.posted_at desc nulls last, r.id desc), '[]') into output
    from (select * from public.purchase_receipts
      where p_id is null or id = p_id
      order by status = 'DRAFT' desc, posted_at desc nulls last, id desc
      limit page_size + 1 offset (p_page-1)*page_size) r
    join public.suppliers s on s.id = r.supplier_id
    left join public.profiles creator on creator.id = r.actor_id left join public.profiles poster on poster.id = r.posted_by;
    if p_id is not null or p_page = 1 then
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'active', active) order by name, id), '[]')
        into related from public.suppliers;
    end if;
    return jsonb_build_object('rows', output, 'suppliers', coalesce(related, '[]'::jsonb), 'ingredients',
      case when p_id is not null or p_page = 1 then coffee_private.phase9_ingredient_choices() else '[]'::jsonb end,
      'hasMore', jsonb_array_length(output) > page_size);
  elsif p_section = 'stock-movements' then
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'at', m.posted_at, 'type', m.type,
      'ingredient', i.name, 'ingredientId', i.id, 'unit', i.unit, 'quantity', m.qty_signed::text,
      'unitCost', m.unit_cost_snapshot::text, 'value', m.value::text, 'order', o.code,
      'receipt', r.code, 'receiptId', r.id, 'actor', a.full_name, 'reason', m.reason,
      'correctionId', log.metadata->>'correctionId') order by m.posted_at desc, m.id desc), '[]') into output
    from (select * from public.stock_movements where p_ingredient is null or ingredient_id = p_ingredient
      order by posted_at desc, id desc limit page_size+1 offset (p_page-1)*page_size) m
    join public.ingredients i on i.id = m.ingredient_id left join public.orders o on o.id = m.order_id
    left join public.purchase_receipts r on r.id = m.receipt_id left join public.profiles a on a.id = m.actor_id
    left join lateral (select metadata from public.audit_logs where entity_id = m.id and action = 'STOCK_COUNT_ADJUSTED'
      order by created_at desc limit 1) log on m.type = 'ADJUSTMENT';
    return jsonb_build_object('rows', output, 'hasMore', jsonb_array_length(output) > page_size,
      'ingredients', coffee_private.phase9_ingredient_choices());
  else
    raise exception 'INVALID_INVENTORY_INPUT' using errcode = '22023';
  end if;
  return jsonb_build_object('rows', output);
end
$$;

-- Call with the order locked. Compare its complete reservation set with its frozen quantities.
create function coffee_private.phase9_consume(p_order uuid, p_actor uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform i.id from public.ingredients i join public.reservations r on r.ingredient_id = i.id
  where r.order_id = p_order order by i.id for update of i;
  if not found or exists (select 1 from public.stock_movements where order_id = p_order and type = 'OUT')
    or exists (
      select 1 from (
        select s.ingredient_id, sum(s.quantity) qty, min(s.unit) first_unit, max(s.unit) last_unit
        from public.order_recipe_snapshots s join public.order_items l on l.id = s.order_item_id
        where l.order_id = p_order group by s.ingredient_id
      ) snapshot full join (select * from public.reservations where order_id = p_order) held using (ingredient_id)
      join public.ingredients i on i.id = coalesce(snapshot.ingredient_id, held.ingredient_id)
      where snapshot.qty is distinct from held.qty or held.status is distinct from 'HELD'
        or snapshot.first_unit is distinct from i.unit or snapshot.last_unit is distinct from i.unit
        or i.reserved < held.qty or i.on_hand < held.qty or i.reserved is distinct from (
          select sum(r.qty) from public.reservations r where r.ingredient_id = i.id and r.status = 'HELD'
        )
    ) or exists (
      select 1 from public.order_items l where l.order_id = p_order
      and not exists (select 1 from public.order_recipe_snapshots s where s.order_item_id = l.id)
    ) then raise exception 'STOCK_RESERVATION_MISMATCH'; end if;

  insert into public.stock_movements(ingredient_id, type, qty_signed, unit_cost_snapshot, order_id, event_key, actor_id)
  select i.id, 'OUT', -r.qty, i.avg_cost, p_order, 'phase9:issue:' || p_order || ':' || i.id, p_actor
  from public.reservations r join public.ingredients i on i.id = r.ingredient_id
  where r.order_id = p_order order by i.id;
  update public.ingredients i set on_hand = i.on_hand-r.qty, reserved = i.reserved-r.qty
  from public.reservations r where r.order_id = p_order and r.ingredient_id = i.id;
  update public.reservations set status = 'CONSUMED' where order_id = p_order;
end
$$;

-- Phase 10 reads this amount in the locked settlement/cancellation transaction.
-- Historic issue rows are included. Never price consumed quantities again at today's cost.
create function coffee_private.phase9_frozen_issue_cost(p_order uuid) returns bigint
language sql stable set search_path = '' as $$
  select sum(value)::bigint from public.stock_movements where order_id = p_order and type = 'OUT'
$$;

create or replace function public.phase7_transition(p_order uuid, p_expected text, p_target text, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
  order_row public.orders;
begin
  actor := coffee_private.phase9_actor(array['ADMIN', 'MANAGER', 'STAFF']);
  select * into order_row from public.orders o where o.id = p_order
    and coffee_private.phase7_can_read(actor.role, o, actor.id) for update;
  if not found then raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002'; end if;
  if (p_expected, p_target, order_row.status) = ('ACCEPTED', 'PREPARING', 'PREPARING') and exists (
    select 1 from public.reservations where order_id = p_order and status = 'CONSUMED'
  ) and exists (
    select 1 from public.stock_movements where order_id = p_order and type = 'OUT' and event_key like 'phase9:issue:%'
  ) then return 'PREPARING'; end if;
  if order_row.status is distinct from p_expected then raise exception 'ORDER_CHANGED'; end if;
  if coffee_private.phase7_edge(order_row.status, p_target) is not true then raise exception 'INVALID_TRANSITION'; end if;

  if p_target = 'COMPLETED' or (p_target = 'CANCELLED' and order_row.status not in ('PENDING', 'ACCEPTED')) then
    raise exception 'PHASE_DISABLED';
  end if;
  if p_target = 'CANCELLED' then
    if p_reason is null or length(btrim(p_reason)) not between 1 and 250 then raise exception 'REASON_REQUIRED'; end if;
    if exists (select 1 from public.payments where order_id = p_order and kind = 'CHARGE' and status in ('PENDING', 'CONFIRMED'))
      or exists (select 1 from public.reservations where order_id = p_order and status = 'CONSUMED')
      or exists (select 1 from public.stock_movements where order_id = p_order and type = 'OUT') then
      raise exception 'CANCELLATION_BLOCKED';
    end if;
    perform coffee_private.phase7_cancel(array[p_order], actor.id, actor.full_name, btrim(p_reason), 'ORDER_TRANSITION');
    return p_target;
  end if;

  if p_target = 'ACCEPTED' and order_row.source = 'QR' and order_row.reservation_expires_at <= clock_timestamp()
    and not exists (select 1 from public.payments p where p.order_id = p_order and p.kind = 'CHARGE'
      and p.status in ('PENDING', 'CONFIRMED')) then raise exception 'ORDER_EXPIRED'; end if;
  if p_target = 'PREPARING' then
    if coffee_private.phase7_payment_status(p_order, order_row.total) <> 'PAID' then raise exception 'PAYMENT_REQUIRED'; end if;
    perform coffee_private.phase9_consume(p_order, actor.id);
  elsif p_target in ('READY', 'SERVED') and (
    coffee_private.phase9_frozen_issue_cost(p_order) is null or not exists (
      select 1 from public.reservations where order_id = p_order
    ) or exists (select 1 from public.reservations where order_id = p_order and status <> 'CONSUMED')
  ) then raise exception 'STOCK_RESERVATION_MISMATCH'; end if;

  update public.orders set status = p_target where id = p_order;
  perform coffee_private.phase9_audit(actor.id, 'ORDER_TRANSITION', 'orders', p_order,
    jsonb_build_object('from', order_row.status, 'to', p_target, 'employee', actor.full_name)
      || case when p_target = 'PREPARING' then jsonb_build_object('reservationStatus', 'CONSUMED') else '{}'::jsonb end);
  return p_target;
end
$$;

revoke all on function coffee_private.phase9_guard_purchase(), coffee_private.phase9_actor(text[]),
  coffee_private.phase9_audit(uuid,text,text,uuid,jsonb), coffee_private.phase9_decimal(text,integer,integer),
  coffee_private.phase9_save_reference(text,jsonb,uuid), coffee_private.phase9_lines(jsonb,boolean),
  coffee_private.phase9_topping_quantities(uuid), coffee_private.phase9_recipe_token(jsonb),
  coffee_private.phase9_save_recipe(jsonb,uuid), coffee_private.phase9_save_purchase(jsonb,uuid),
  coffee_private.phase9_finish_purchase(text,jsonb,uuid), coffee_private.phase9_adjust_stock(jsonb,uuid),
  coffee_private.phase9_ingredient_choices(), coffee_private.phase9_consume(uuid,uuid),
  coffee_private.phase9_frozen_issue_cost(uuid) from public, anon, authenticated, service_role;
revoke all on function public.phase9_inventory_read(text,uuid,integer,uuid),
  public.phase9_inventory_write(text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.phase9_inventory_read(text,uuid,integer,uuid),
  public.phase9_inventory_write(text,jsonb) to authenticated;
