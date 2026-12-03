-- Extend recipe choices while preserving existing carts, order snapshots and function grants.
alter table coffee_private.recipe_customizations
  drop constraint recipe_customizations_choice_check,
  add constraint recipe_customizations_choice_check check (
    (kind = 'sugar' and choice in ('LESS', 'NONE', 'MORE', 'PCT_30', 'PCT_50', 'PCT_70', 'PCT_100'))
    or (kind = 'ice' and choice in ('LESS', 'NONE', 'MORE', 'REGULAR'))
  );

-- Keep legacy canonicalization so the same carts still produce the same request hash.
create or replace function coffee_private.phase6_cart(p_items jsonb) returns jsonb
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
      or sugar not in ('DEFAULT', 'LESS', 'NONE', 'MORE', 'PCT_30', 'PCT_50', 'PCT_70', 'PCT_100')
      or ice not in ('DEFAULT', 'LESS', 'NONE', 'MORE', 'REGULAR') then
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
