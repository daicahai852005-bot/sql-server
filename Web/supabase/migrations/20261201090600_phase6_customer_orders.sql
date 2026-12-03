alter table public.orders
  add column reservation_expires_at timestamptz,
  add column table_code_snapshot text;

alter table public.order_items
  add column base_price_snapshot bigint,
  add column size_delta_snapshot bigint,
  add constraint phase6_unit_price_snapshot check (
    (base_price_snapshot is null and size_delta_snapshot is null) or
    (base_price_snapshot is not null and size_delta_snapshot is not null
     and base_price_snapshot >= 0 and size_delta_snapshot >= 0
     and unit_price = base_price_snapshot + size_delta_snapshot)
  );

create index phase6_expiring_orders on public.orders(reservation_expires_at, id)
  where source = 'QR' and status = 'PENDING' and reservation_expires_at is not null;

-- Amounts replace the corresponding recipe item's per-drink quantity.
create table coffee_private.recipe_customizations (
  recipe_id uuid not null,
  ingredient_id uuid not null,
  kind text not null check (kind in ('sugar', 'ice')),
  choice text not null check (choice in ('LESS', 'NONE', 'MORE')),
  quantity numeric(18,6) not null check (
    quantity >= 0 and quantity < 'Infinity'::numeric and (choice <> 'NONE' or quantity = 0)
  ),
  primary key (recipe_id, kind, choice),
  foreign key (recipe_id, ingredient_id) references public.recipe_items(recipe_id, ingredient_id)
);
alter table coffee_private.recipe_customizations enable row level security;
revoke all on coffee_private.recipe_customizations from public, anon, authenticated, service_role;

create function public.phase6_menu_choices() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'productId', p.id, 'variantId', r.variant_id,
    'sugar', coalesce(choices.sugar, '[]'::jsonb), 'ice', coalesce(choices.ice, '[]'::jsonb)
  )), '[]'::jsonb)
  from public.recipes r join public.products p on p.id = r.product_id
  join public.categories c on c.id = p.category_id
  left join public.product_variants v on v.id = r.variant_id and v.product_id = p.id
  left join lateral (
    select jsonb_agg(a.choice order by a.choice) filter (where a.kind = 'sugar') as sugar,
           jsonb_agg(a.choice order by a.choice) filter (where a.kind = 'ice') as ice
    from coffee_private.recipe_customizations a
    where a.recipe_id = r.id
      -- Avoid exposing choices for both controls that replace the same ingredient.
      and not exists (
        select 1 from coffee_private.recipe_customizations b
        where b.recipe_id = a.recipe_id and b.ingredient_id = a.ingredient_id and b.kind <> a.kind
      )
      and exists (
        select 1 from public.recipe_items ri where ri.recipe_id = a.recipe_id
        group by ri.recipe_id having sum(case when ri.ingredient_id = a.ingredient_id then a.quantity else ri.quantity end) > 0
      )
  ) choices on true
  where p.active and p.available and c.active and r.active
    and (r.variant_id is null or v.active)
    and coffee_private.recipe_ready(p.id, r.variant_id)
$$;

create function public.phase6_session(p_hash text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'code', t.code, 'expiresAt', s.expires_at)
  from public.table_sessions s join public.dining_tables t on t.id = s.table_id
  where s.token_hash = p_hash and p_hash ~ '^[0-9a-f]{64}$'
    and s.closed_at is null and s.expires_at > statement_timestamp() and t.active
$$;

-- Canonicalize validated carts so line and topping order do not affect retries.
create function coffee_private.phase6_cart(p_items jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  raw jsonb;
  choice jsonb;
  line jsonb;
  toppings jsonb;
  items jsonb := '[]';
  total_quantity integer := 0;
  quantity integer;
  product uuid;
  variant uuid;
  topping uuid;
  note text;
  sugar text;
  ice text;
  pattern constant text := '^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$';
begin
  if jsonb_typeof(p_items) is distinct from 'array' or pg_column_size(p_items) > 65536 then
    raise exception 'INVALID_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'INVALID_CART' using errcode = 'P0001';
  end if;
  for raw in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(raw) <> 'object' or (raw->>'productId' ~ pattern) is not true
      or (raw->>'variantId' is not null and raw->>'variantId' !~ pattern)
      or jsonb_typeof(raw->'quantity') is distinct from 'number'
      or (raw->>'quantity' ~ '^([1-9]|1[0-9]|20)$') is not true
      or (raw ? 'note' and jsonb_typeof(raw->'note') is distinct from 'string')
      or length(coalesce(raw->>'note', '')) > 250
      or jsonb_typeof(raw->'toppings') is distinct from 'array' then
      raise exception 'INVALID_CART' using errcode = 'P0001';
    end if;
    product := (raw->>'productId')::uuid;
    variant := (raw->>'variantId')::uuid;
    quantity := (raw->>'quantity')::integer;
    total_quantity := total_quantity + quantity;
    note := btrim(coalesce(raw->>'note', ''));
    sugar := coalesce(raw->>'sugar', 'DEFAULT');
    ice := coalesce(raw->>'ice', 'DEFAULT');
    if total_quantity > 60 or jsonb_array_length(raw->'toppings') > 5
      or sugar not in ('DEFAULT', 'LESS', 'NONE', 'MORE') or ice not in ('DEFAULT', 'LESS', 'NONE', 'MORE') then
      raise exception 'INVALID_CART' using errcode = 'P0001';
    end if;

    toppings := '[]';
    for choice in select value from jsonb_array_elements(raw->'toppings') loop
      if jsonb_typeof(choice) <> 'object' or (choice->>'id' ~ pattern) is not true
        or jsonb_typeof(choice->'quantity') is distinct from 'number'
        or (choice->>'quantity' ~ '^[1-3]$') is not true then
        raise exception 'INVALID_CART' using errcode = 'P0001';
      end if;
      topping := (choice->>'id')::uuid;
      if toppings @> jsonb_build_array(jsonb_build_object('id', topping)) then
        raise exception 'INVALID_OPTION' using errcode = 'P0001';
      end if;
      toppings := toppings || jsonb_build_array(jsonb_build_object('id', topping, 'quantity', (choice->>'quantity')::integer));
    end loop;
    select coalesce(jsonb_agg(value order by value->>'id'), '[]') into toppings from jsonb_array_elements(toppings);
    line := jsonb_build_object(
      'productId', product, 'variantId', variant, 'quantity', quantity,
      'toppings', toppings, 'sugar', sugar, 'ice', ice, 'note', note
    );
    items := items || jsonb_build_array(line);
  end loop;
  -- Separate lines with the same customization are equivalent to their combined quantity.
  select jsonb_agg(config || jsonb_build_object('quantity', qty) order by config::text)
    into items
  from (
    select value - 'quantity' as config, sum((value->>'quantity')::integer) as qty
    from jsonb_array_elements(items) group by value - 'quantity'
  ) normalized;
  if exists (select 1 from jsonb_array_elements(items) cart where (cart->>'quantity')::integer > 20) then
    raise exception 'INVALID_CART' using errcode = 'P0001';
  end if;
  return items;
end
$$;

-- Materialize price and ingredient snapshots from one MVCC snapshot.
create function coffee_private.phase6_price(p_cart jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  line jsonb;
  choice jsonb;
  product public.products%rowtype;
  variant public.product_variants%rowtype;
  recipe public.recipes%rowtype;
  topping public.toppings%rowtype;
  sugar coffee_private.recipe_customizations%rowtype;
  ice coffee_private.recipe_customizations%rowtype;
  size_price bigint;
  topping_price numeric;
  units integer;
  priced_toppings jsonb;
  needs jsonb;
  priced jsonb := '[]';
  unit_price numeric;
  line_total numeric;
begin
  for line in select value from jsonb_array_elements(p_cart) loop
    units := (line->>'quantity')::integer;
    select p.* into product from public.products p
      join public.categories c on c.id = p.category_id
    where p.id = (line->>'productId')::uuid and p.active and p.available and c.active;
    if not found then raise exception 'PRODUCT_UNAVAILABLE' using errcode = 'P0001'; end if;

    variant := null;
    size_price := 0;
    if line->>'variantId' is not null then
      select * into variant from public.product_variants v
      where v.id = (line->>'variantId')::uuid and v.product_id = product.id and v.active;
      if not found then raise exception 'INVALID_OPTION' using errcode = 'P0001'; end if;
      size_price := variant.price_delta;
    end if;
    select * into recipe from public.recipes r
    where r.product_id = product.id and r.variant_id is not distinct from variant.id and r.active;
    if not found or not coffee_private.recipe_ready(product.id, variant.id) then
      raise exception 'RECIPE_UNAVAILABLE' using errcode = 'P0001';
    end if;

    sugar := null;
    ice := null;
    select * into sugar from coffee_private.recipe_customizations a
    where a.recipe_id = recipe.id and a.kind = 'sugar' and a.choice = line->>'sugar'
      and not exists (select 1 from coffee_private.recipe_customizations b
        where b.recipe_id = a.recipe_id and b.ingredient_id = a.ingredient_id and b.kind <> a.kind);
    select * into ice from coffee_private.recipe_customizations a
    where a.recipe_id = recipe.id and a.kind = 'ice' and a.choice = line->>'ice'
      and not exists (select 1 from coffee_private.recipe_customizations b
        where b.recipe_id = a.recipe_id and b.ingredient_id = a.ingredient_id and b.kind <> a.kind);
    if (line->>'sugar' <> 'DEFAULT' and sugar.recipe_id is null) or (line->>'ice' <> 'DEFAULT' and ice.recipe_id is null)
      or not exists (
        select 1 from public.recipe_items ri where ri.recipe_id = recipe.id
        and (case when ri.ingredient_id = sugar.ingredient_id then sugar.quantity
                  when ri.ingredient_id = ice.ingredient_id then ice.quantity else ri.quantity end) > 0
      ) then
      raise exception 'INVALID_OPTION' using errcode = 'P0001';
    end if;

    priced_toppings := '[]';
    topping_price := 0;
    for choice in select value from jsonb_array_elements(line->'toppings') loop
      select t.* into topping from public.toppings t
      join public.product_toppings pt on pt.topping_id = t.id
      where t.id = (choice->>'id')::uuid and pt.product_id = product.id and t.active;
      if not found or not exists (
        select 1 from public.topping_recipe_items tr join public.ingredients i on i.id = tr.ingredient_id
        where tr.topping_id = topping.id group by tr.topping_id having bool_and(i.active)
      ) then raise exception 'INVALID_OPTION' using errcode = 'P0001'; end if;
      topping_price := topping_price + topping.price::numeric * (choice->>'quantity')::integer;
      priced_toppings := priced_toppings || jsonb_build_array(choice || jsonb_build_object(
        'name', topping.name, 'price', topping.price::text
      ));
    end loop;
    unit_price := product.base_price::numeric + size_price;
    line_total := (unit_price + topping_price) * units;
    if line_total > 9223372036854775807 then raise exception 'PRICE_LIMIT' using errcode = 'P0001'; end if;

    select jsonb_agg(jsonb_build_object('id', n.id, 'quantity', n.qty * units, 'unit', i.unit) order by n.id)
      into needs
    from (
      select ingredient_id as id, sum(qty) as qty from (
        select ri.ingredient_id,
          case when ri.ingredient_id = sugar.ingredient_id then sugar.quantity
               when ri.ingredient_id = ice.ingredient_id then ice.quantity else ri.quantity end as qty
        from public.recipe_items ri where ri.recipe_id = recipe.id
        union all
        select tr.ingredient_id, tr.quantity * (t.value->>'quantity')::integer
        from jsonb_array_elements(priced_toppings) t
        join public.topping_recipe_items tr on tr.topping_id = (t.value->>'id')::uuid
      ) quantities group by ingredient_id having sum(qty) > 0
    ) n join public.ingredients i on i.id = n.id;

    priced := priced || jsonb_build_array(line || jsonb_build_object(
      'name', product.name, 'variant', variant.name, 'basePrice', product.base_price::text,
      'sizePrice', size_price::text, 'unitPrice', unit_price::text,
      'lineTotal', line_total::text, 'toppings', priced_toppings,
      'needs', needs, 'recipeVersion', recipe.version
    ));
  end loop;
  return priced;
end
$$;

create function coffee_private.phase6_order_result(p_order uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'code', o.code, 'table', coalesce(o.table_code_snapshot, t.code),
    'total', o.total::text, 'status', o.status, 'createdAt', o.created_at,
    'reservationExpiresAt', o.reservation_expires_at,
    'paymentStatus', case
      when pay.charged > 0 and pay.refunded >= pay.charged then 'REFUNDED'
      when pay.refunded > 0 then 'PARTIALLY_REFUNDED'
      when pay.charged > 0 and pay.charged >= o.total then 'PAID'
      when pay.pending then 'PENDING' when pay.failed then 'FAILED' else 'UNPAID'
    end,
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
  from public.orders o join public.dining_tables t on t.id = o.table_id
  cross join lateral (
    select coalesce(sum(amount) filter (where kind = 'CHARGE' and status = 'CONFIRMED'), 0) charged,
           coalesce(sum(amount) filter (where kind = 'REFUND' and status = 'CONFIRMED'), 0) refunded,
           bool_or(kind = 'CHARGE' and status = 'PENDING') pending,
           bool_or(kind = 'CHARGE' and status = 'FAILED') failed
    from public.payments p where p.order_id = o.id
  ) pay
  where o.id = p_order
$$;

create function public.phase6_checkout(
  p_hash text, p_session_id uuid, p_key uuid, p_items jsonb, p_quote text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.table_sessions%rowtype;
  table_row public.dining_tables%rowtype;
  order_row public.orders%rowtype;
  cart jsonb;
  priced jsonb;
  summary jsonb;
  needs jsonb;
  line jsonb;
  order_item_id uuid;
  cart_hash text;
  fingerprint text;
  total numeric;
  attempts integer;
begin
  if p_key is null or p_session_id is null then raise exception 'INVALID_CART' using errcode = 'P0001'; end if;
  cart := coffee_private.phase6_cart(p_items);
  if (p_hash ~ '^[0-9a-f]{64}$') is not true then raise exception 'INVALID_SESSION' using errcode = 'P0001'; end if;
  -- Match the Phase 5 lock order so opening, closing and rotating a table serializes with checkout.
  select t.* into table_row from public.dining_tables t
  join public.table_sessions s on s.table_id = t.id
  where s.id = p_session_id and s.token_hash = p_hash and t.active for share of t;
  if not found then raise exception 'INVALID_SESSION' using errcode = 'P0001'; end if;
  select * into session_row from public.table_sessions s
  where s.id = p_session_id and s.table_id = table_row.id and s.token_hash = p_hash
    and s.closed_at is null and s.expires_at > clock_timestamp() for update;
  if not found then raise exception 'INVALID_SESSION' using errcode = 'P0001'; end if;

  cart_hash := encode(sha256(convert_to(cart::text, 'UTF8')), 'hex');
  select * into order_row from public.orders
  where session_id = session_row.id and source = 'QR' and idempotency_key = p_key::text;
  if found then
    if order_row.request_hash <> cart_hash then raise exception 'IDEMPOTENCY_CONFLICT' using errcode = 'P0001'; end if;
    return jsonb_build_object('kind', 'order', 'order', coffee_private.phase6_order_result(order_row.id));
  end if;

  priced := coffee_private.phase6_price(cart);
  select sum((value->>'lineTotal')::numeric),
         jsonb_agg(value - 'needs' - 'recipeVersion' order by ordinality)
    into total, summary from jsonb_array_elements(priced) with ordinality;
  if total > 9223372036854775807 then raise exception 'PRICE_LIMIT' using errcode = 'P0001'; end if;
  fingerprint := encode(sha256(convert_to(summary::text, 'UTF8')), 'hex');
  select jsonb_object_agg(id, qty) into needs from (
    select n.value->>'id' id, sum((n.value->>'quantity')::numeric) qty
    from jsonb_array_elements(priced) l
    cross join lateral jsonb_array_elements(l.value->'needs') n group by n.value->>'id'
  ) grouped;

  -- Quote calls also check stock. Only confirmed calls acquire ingredient locks.
  if p_quote = fingerprint then
    perform 1 from public.ingredients i where needs ? i.id::text order by i.id for update;
  end if;
  if exists (
    select 1 from jsonb_each_text(needs) n
    left join public.ingredients i on i.id = n.key::uuid
    where i.id is null or not i.active or i.on_hand - i.reserved < n.value::numeric
  ) then raise exception 'OUT_OF_STOCK' using errcode = 'P0001'; end if;
  if session_row.expires_at <= clock_timestamp() then raise exception 'INVALID_SESSION' using errcode = 'P0001'; end if;
  if p_quote is distinct from fingerprint then
    return jsonb_build_object('kind', 'quote', 'quote', jsonb_build_object(
      'id', fingerprint, 'table', table_row.code, 'total', total::text, 'lines', summary
    ));
  end if;

  for attempts in 1..3 loop
    insert into public.orders(
      code, table_id, session_id, source, status, total, idempotency_key, request_hash, reservation_expires_at, table_code_snapshot
    ) values (
      'H-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 10)),
      table_row.id, session_row.id, 'QR', 'PENDING', total::bigint, p_key::text, cart_hash,
      clock_timestamp() + interval '15 minutes', table_row.code
    ) on conflict (code) do nothing returning * into order_row;
    exit when found;
  end loop;
  if order_row.id is null then raise exception 'Could not generate order code'; end if;

  for line in select value from jsonb_array_elements(priced) loop
    insert into public.order_items(
      order_id, product_id, name_snapshot, variant_snapshot, unit_price, qty, note, sugar, ice,
      line_total, base_price_snapshot, size_delta_snapshot
    ) values (
      order_row.id, (line->>'productId')::uuid, line->>'name', line->>'variant', (line->>'unitPrice')::bigint,
      (line->>'quantity')::integer, nullif(line->>'note', ''), line->>'sugar', line->>'ice',
      (line->>'lineTotal')::bigint, (line->>'basePrice')::bigint, (line->>'sizePrice')::bigint
    ) returning id into order_item_id;
    insert into public.order_item_toppings(order_item_id, topping_id, name_snapshot, price_snapshot, qty)
    select order_item_id, top.id, top.name, top.price, top.quantity
    from jsonb_to_recordset(line->'toppings') top(id uuid, name text, price bigint, quantity integer);
    insert into public.order_recipe_snapshots(order_item_id, ingredient_id, quantity, unit, recipe_version)
    select order_item_id, n.id, n.quantity, n.unit, (line->>'recipeVersion')::integer
    from jsonb_to_recordset(line->'needs') n(id uuid, quantity numeric, unit text);
  end loop;

  insert into public.reservations(order_id, ingredient_id, qty, status)
  select order_row.id, n.key::uuid, n.value::numeric, 'HELD' from jsonb_each_text(needs) n;
  update public.ingredients i set reserved = i.reserved + n.value::numeric
  from jsonb_each_text(needs) n where i.id = n.key::uuid;
  return jsonb_build_object('kind', 'order', 'order', coffee_private.phase6_order_result(order_row.id));
end
$$;

create function public.phase6_track_order(p_hash text, p_order uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coffee_private.phase6_order_result(o.id)
  from public.orders o
  join public.table_sessions s on s.id = o.session_id and s.table_id = o.table_id
  join public.dining_tables t on t.id = s.table_id
  where o.id = p_order and o.source = 'QR' and s.token_hash = p_hash and p_hash ~ '^[0-9a-f]{64}$'
    and s.closed_at is null and s.expires_at > statement_timestamp() and t.active
$$;

create function public.phase6_release_expired(p_limit integer default 50) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  candidates uuid[];
  expired uuid[];
begin
  select array(select o.id from public.orders o
    where o.source = 'QR' and o.status = 'PENDING' and o.reservation_expires_at <= statement_timestamp()
      and not exists (select 1 from public.payments p where p.order_id = o.id
        and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
      and not exists (select 1 from public.reservations r where r.order_id = o.id and r.status = 'CONSUMED')
    order by o.reservation_expires_at, o.id
    limit greatest(1, least(coalesce(p_limit, 50), 100)) for update skip locked)
  into candidates;
  -- Payment writers use the same order lock. Recheck after acquiring it.
  select array(select o.id from public.orders o where o.id = any(candidates)
    and o.status = 'PENDING' and not exists (select 1 from public.payments p
      where p.order_id = o.id and p.kind = 'CHARGE' and p.status in ('PENDING', 'CONFIRMED'))
    and not exists (select 1 from public.reservations r where r.order_id = o.id and r.status = 'CONSUMED'))
  into expired;
  if cardinality(expired) = 0 then return 0; end if;

  perform 1 from public.ingredients i where exists (
    select 1 from public.reservations r where r.order_id = any(expired) and r.ingredient_id = i.id and r.status = 'HELD'
  ) order by i.id for update;
  update public.ingredients i set reserved = i.reserved - held.qty
  from (
    select ingredient_id, sum(qty) as qty from public.reservations
    where order_id = any(expired) and status = 'HELD' group by ingredient_id
  ) held where i.id = held.ingredient_id;
  update public.reservations set status = 'RELEASED' where order_id = any(expired) and status = 'HELD';
  update public.orders set status = 'CANCELLED' where id = any(expired);
  insert into public.audit_logs(action, entity, entity_id, metadata)
  select 'QR_RESERVATION_EXPIRED', 'orders', id, jsonb_build_object('reservationStatus', 'RELEASED')
  from unnest(expired) as orders(id);
  return cardinality(expired);
end
$$;

-- A charge waiting on an order lock must not succeed after the reservation was released.
create function coffee_private.phase6_guard_charge_after_expiry() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind = 'CHARGE' and new.status in ('PENDING', 'CONFIRMED') and exists (
    select 1 from public.orders o where o.id = new.order_id and o.status = 'CANCELLED'
      and o.source = 'QR' and o.reservation_expires_at is not null for update
  ) then
    raise exception 'QR order cancelled';
  end if;
  return new;
end
$$;
create trigger phase6_guard_charge_after_expiry before insert or update of status on public.payments
  for each row execute function coffee_private.phase6_guard_charge_after_expiry();

revoke all on function coffee_private.phase6_cart(jsonb), coffee_private.phase6_price(jsonb),
  coffee_private.phase6_order_result(uuid), coffee_private.phase6_guard_charge_after_expiry()
  from public, anon, authenticated, service_role;
revoke all on function public.phase6_session(text), public.phase6_checkout(text,uuid,uuid,jsonb,text),
  public.phase6_track_order(text,uuid), public.phase6_release_expired(integer), public.phase6_menu_choices()
  from public, anon, authenticated, service_role;
grant execute on function public.phase6_session(text), public.phase6_checkout(text,uuid,uuid,jsonb,text),
  public.phase6_track_order(text,uuid), public.phase6_release_expired(integer) to service_role;
grant execute on function public.phase6_menu_choices() to anon, authenticated;
