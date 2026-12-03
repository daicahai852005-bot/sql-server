alter table public.products add column available boolean not null default true;

create function coffee_private.require_menu_manager() returns void
language plpgsql set search_path = '' as $$
begin
  if coffee_private.active_employee_role() is distinct from 'MANAGER' then
    raise exception 'Manager role required' using errcode = '42501';
  end if;
end $$;
revoke all on function coffee_private.require_menu_manager() from public, anon, authenticated;

create function coffee_private.menu_price(value text) returns bigint
language plpgsql immutable set search_path = '' as $$
begin
  if value is null or value !~ '^[0-9]{1,19}$' then
    raise exception 'Invalid selling price' using errcode = '22023';
  end if;
  if value::numeric > 9223372036854775807 then
    raise exception 'Invalid selling price' using errcode = '22023';
  end if;
  return value::bigint;
end $$;
revoke all on function coffee_private.menu_price(text) from public, anon, authenticated;

create function public.phase5_save_menu(p_kind text, p_id uuid, p_row jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
  label text := btrim(p_row->>'name');
  enabled boolean;
  selling boolean;
  amount bigint;
  parent uuid;
  photo text := nullif(p_row->>'image', '');
  notes text := nullif(btrim(p_row->>'description'), '');
  topping_ids uuid[];
begin
  perform coffee_private.require_menu_manager();
  if label is null or length(label) not between 1 and 100
     or jsonb_typeof(p_row->'active') is distinct from 'boolean' then
    raise exception 'Invalid menu fields' using errcode = '22023';
  end if;
  enabled := (p_row->>'active')::boolean;
  case p_kind
    when 'category' then
      lock table public.categories in share row exclusive mode;
      if exists (select 1 from public.categories where lower(btrim(name)) = lower(label) and id is distinct from p_id) then
        raise exception 'Duplicate category' using errcode = '23505';
      end if;
      if p_id is null then
        insert into public.categories(name, active) values (label, enabled) returning id into saved;
      else
        update public.categories set name = label, active = enabled where id = p_id returning id into saved;
      end if;
    when 'product' then
      amount := coffee_private.menu_price(p_row->>'price');
      parent := (p_row->>'categoryId')::uuid;
      if parent is null or not exists(select 1 from public.categories where id = parent)
         or jsonb_typeof(p_row->'available') is distinct from 'boolean'
         or jsonb_typeof(p_row->'toppingIds') is distinct from 'array'
         or length(notes) > 500
         or (photo is not null and photo !~ '^(/images/hien/(ca-phe-sua|bac-xiu|matcha-latte|tra-dao)\.webp|menu-images/[a-f0-9-]{36}\.webp)$') then
        raise exception 'Invalid product fields' using errcode = '22023';
      end if;
      if jsonb_array_length(p_row->'toppingIds') > 100 then
        raise exception 'Too many toppings' using errcode = '22023';
      end if;
      topping_ids := array(select distinct value::uuid from jsonb_array_elements_text(p_row->'toppingIds'));
      if exists(select 1 from unnest(topping_ids) as t(id)
        where not exists(select 1 from public.toppings where id = t.id)) then
        raise exception 'Invalid topping' using errcode = '22023';
      end if;
      selling := (p_row->>'available')::boolean;
      if p_id is null then
        insert into public.products(category_id, name, description, base_price, image_url, active, available)
        values (parent, label, notes, amount, photo, enabled, selling) returning id into saved;
      else
        update public.products set category_id = parent, name = label, description = notes,
          base_price = amount, image_url = photo, active = enabled, available = selling
          where id = p_id returning id into saved;
      end if;
      if saved is not null then
        delete from public.product_toppings where product_id = saved and not (topping_id = any(topping_ids));
        insert into public.product_toppings(product_id, topping_id)
        select saved, unnest(topping_ids) on conflict do nothing;
      end if;
    when 'variant' then
      amount := coffee_private.menu_price(p_row->>'price');
      parent := (p_row->>'productId')::uuid;
      if parent is null or not exists(select 1 from public.products where id = parent) then
        raise exception 'Invalid product' using errcode = '22023';
      end if;
      if p_id is null then
        insert into public.product_variants(product_id, name, price_delta, active)
        values (parent, label, amount, enabled) returning id into saved;
      else
        update public.product_variants set name = label, price_delta = amount, active = enabled
        where id = p_id and product_id = parent returning id into saved;
      end if;
    when 'topping' then
      amount := coffee_private.menu_price(p_row->>'price');
      if p_id is null then
        insert into public.toppings(name, price, active) values (label, amount, enabled) returning id into saved;
      else
        update public.toppings t set name = label, price = amount, active = enabled
        where t.id = p_id returning t.id into saved;
      end if;
    else
      raise exception 'Invalid menu operation' using errcode = '22023';
  end case;
  if saved is null then raise exception 'Menu record not found' using errcode = 'P0002'; end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id)
  values (auth.uid(), 'MENU_SAVED', p_kind, saved);
  return saved;
end $$;

create function public.phase5_save_table(p_id uuid, p_code text, p_active boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
  normalized text := upper(btrim(p_code));
begin
  perform coffee_private.require_menu_manager();
  if normalized is null or normalized !~ '^[A-Z0-9][A-Z0-9_-]{0,19}$' or p_active is null then
    raise exception 'Invalid table code' using errcode = '22023';
  end if;
  if exists(select 1 from public.dining_tables where upper(btrim(code)) = normalized and id is distinct from p_id) then
    raise exception 'Duplicate table code' using errcode = '23505';
  end if;
  if p_id is null then
    insert into public.dining_tables(code, active) values (normalized, p_active) returning id into saved;
  else
    update public.dining_tables set code = normalized, active = p_active where id = p_id returning id into saved;
  end if;
  if saved is null then raise exception 'Table not found' using errcode = 'P0002'; end if;
  if not p_active then
    update public.table_sessions set closed_at = clock_timestamp()
    where table_id = saved and closed_at is null;
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id)
  values (auth.uid(), 'TABLE_SAVED', 'dining_table', saved);
  return saved;
end $$;

create function public.phase5_table_session(p_table_id uuid, p_action text, p_expected uuid, p_hash text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  dining public.dining_tables%rowtype;
  session_row public.table_sessions%rowtype;
  moment timestamptz;
begin
  perform coffee_private.require_menu_manager();
  if p_action is null or p_action not in ('open', 'close', 'rotate')
    or (p_action <> 'close' and (p_hash is null or p_hash !~ '^[0-9a-f]{64}$')) then
    raise exception 'Invalid session operation' using errcode = '22023';
  end if;
  select * into dining from public.dining_tables where id = p_table_id for update;
  if not found then raise exception 'Table not found' using errcode = 'P0002'; end if;
  if not dining.active then raise exception 'Inactive table' using errcode = '23514'; end if;
  moment := clock_timestamp();
  update public.table_sessions set closed_at = moment
    where table_id = p_table_id and closed_at is null and expires_at <= moment;
  select * into session_row from public.table_sessions where table_id = p_table_id and closed_at is null;
  if (p_action = 'open' and session_row.id is not null)
     or (p_action <> 'open' and (session_row.id is null or session_row.id is distinct from p_expected)) then
    raise exception 'Session changed' using errcode = '23505';
  end if;
  if p_action <> 'open' then
    update public.table_sessions set closed_at = moment where id = session_row.id;
  end if;
  if p_action <> 'close' then
    insert into public.table_sessions(table_id, token_hash, expires_at)
    values (p_table_id, p_hash, moment + interval '4 hours') returning * into session_row;
  end if;
  insert into public.audit_logs(actor_id, action, entity, entity_id)
  values (auth.uid(), 'TABLE_SESSION_' || upper(p_action), 'table_session', session_row.id);
  return jsonb_build_object('id', session_row.id, 'code', dining.code, 'expiresAt', session_row.expires_at);
end $$;

create function public.phase5_admin_menu() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform coffee_private.require_menu_manager();
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'active', active) order by name, id) from public.categories), '[]'),
    'products', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'categoryId', p.category_id, 'active', p.active,
      'available', p.available, 'description', p.description, 'price', p.base_price::text, 'image', p.image_url,
      'toppingIds', coalesce((select jsonb_agg(topping_id order by topping_id) from public.product_toppings where product_id = p.id), '[]')
    ) order by p.name, p.id) from public.products p), '[]'),
    'variants', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'productId', product_id, 'name', name, 'active', active, 'price', price_delta::text) order by name, id) from public.product_variants), '[]'),
    'toppings', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'active', active, 'price', price::text) order by name, id) from public.toppings), '[]')
  );
end $$;

create function public.phase5_admin_tables() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform coffee_private.require_menu_manager();
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id', t.id, 'code', t.code, 'active', t.active, 'sessionId', s.id, 'expiresAt', s.expires_at,
    'sessionStatus', case when s.id is null then 'closed' when s.expires_at <= statement_timestamp() then 'expired' else 'open' end
  ) order by t.code, t.id)
  from public.dining_tables t left join public.table_sessions s on s.table_id = t.id and s.closed_at is null), '[]');
end $$;

create function coffee_private.recipe_ready(p_product uuid, p_variant uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.recipes r
    join public.recipe_items ri on ri.recipe_id = r.id
    join public.ingredients i on i.id = ri.ingredient_id
    where r.product_id = p_product and r.variant_id is not distinct from p_variant and r.active
    group by r.id having bool_and(i.active)
  )
$$;
revoke all on function coffee_private.recipe_ready(uuid, uuid) from public, anon, authenticated;

create function public.phase5_public_menu() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by name, id) from public.categories where active), '[]'),
    'products', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'categoryId', p.category_id, 'description', p.description, 'price', p.base_price::text,
      'image', case when p.image_url ~ '^(/images/hien/(ca-phe-sua|bac-xiu|matcha-latte|tra-dao)\.webp|menu-images/[a-f0-9-]{36}\.webp)$' then p.image_url end,
      'available', p.available and (coffee_private.recipe_ready(p.id, null) or exists(
        select 1 from public.product_variants v where v.product_id = p.id and v.active and coffee_private.recipe_ready(p.id, v.id))),
      'variants', coalesce((
        select jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name, 'price', v.price_delta::text,
          'available', p.available and coffee_private.recipe_ready(p.id, v.id)) order by v.name, v.id)
        from public.product_variants v where v.product_id = p.id and v.active
      ), '[]'),
      'toppings', coalesce((
        select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'price', t.price::text, 'available', exists(
          select 1 from public.topping_recipe_items ti join public.ingredients i on i.id = ti.ingredient_id
          where ti.topping_id = t.id group by ti.topping_id having bool_and(i.active)
        )) order by t.name, t.id)
        from public.product_toppings pt join public.toppings t on t.id = pt.topping_id
        where pt.product_id = p.id and t.active
      ), '[]')
    ) order by p.name, p.id)
    from public.products p join public.categories c on c.id = p.category_id where p.active and c.active), '[]')
  )
$$;

create function public.phase5_resolve_session(p_hash text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
      when s.closed_at < s.expires_at or not t.active then jsonb_build_object('status', 'closed')
      when s.expires_at <= statement_timestamp() then jsonb_build_object('status', 'expired')
      else jsonb_build_object('status', 'valid', 'code', t.code, 'expiresAt', s.expires_at)
    end
    from public.table_sessions s join public.dining_tables t on t.id = s.table_id
    where s.token_hash = p_hash and p_hash ~ '^[0-9a-f]{64}$'
  ), jsonb_build_object('status', 'invalid'))
$$;

revoke all on function public.phase5_save_menu(text,uuid,jsonb), public.phase5_save_table(uuid,text,boolean),
  public.phase5_table_session(uuid,text,uuid,text), public.phase5_admin_menu(), public.phase5_admin_tables()
  from public, anon, authenticated;
grant execute on function public.phase5_save_menu(text,uuid,jsonb), public.phase5_save_table(uuid,text,boolean),
  public.phase5_table_session(uuid,text,uuid,text), public.phase5_admin_menu(), public.phase5_admin_tables()
  to authenticated;
revoke all on function public.phase5_public_menu(), public.phase5_resolve_session(text) from public, anon, authenticated;
grant execute on function public.phase5_public_menu(), public.phase5_resolve_session(text) to anon, authenticated;
