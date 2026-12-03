-- Illustrative academic data. Run after seed.sql and migrations in an isolated dev database.
-- Leaves product activation, existing recipes, prices, balances and historical documents intact.
do $$
declare
  drink record;
  size_option record;
  topping record;
  product_key uuid;
  variant_key uuid;
  recipe_key uuid;
  topping_key uuid;
  ingredients jsonb;
begin
  if (select count(*) from public.products p join public.categories c on c.id = p.category_id
      where (c.name, p.name) in (('Cà phê','Cà phê sữa'), ('Cà phê','Bạc xỉu'),
        ('Matcha','Matcha Latte'), ('Trà','Trà đào cam sả'))) <> 4 then
    raise exception 'Apply only to a development catalog containing the four original products';
  end if;

  -- New ingredients start at zero. Post a test purchase to supply stock and actual average cost.
  insert into public.ingredients(code, name, unit) values
    ('CF','Cà phê','g'), ('MILK','Sữa đặc','ml'), ('ICE','Đá','g'),
    ('CUP','Ly','piece'), ('STRAW','Ống hút','piece'),
    ('DEMO61_SUGAR','Đường cát','g'), ('DEMO61_FRESH_MILK','Sữa tươi','ml'),
    ('DEMO61_MATCHA','Bột matcha','g'), ('DEMO61_TEA','Trà đen','g'),
    ('DEMO61_PEACH','Đào miếng','g'), ('DEMO61_ORANGE','Nước cam','ml'),
    ('DEMO61_LEMONGRASS','Sả','g'), ('DEMO61_WATER','Nước lọc','ml'),
    ('DEMO61_PEARLS','Trân châu đã nấu','g'), ('DEMO61_JELLY','Thạch cà phê thành phẩm','g'),
    ('DEMO61_FOAM','Kem sữa dùng cho milk foam','ml')
  on conflict (code) do nothing;

  if exists (
    select 1 from public.ingredients i
    join (values ('CF','g'),('MILK','ml'),('ICE','g'),('CUP','piece'),('STRAW','piece'),
      ('DEMO61_SUGAR','g'),('DEMO61_FRESH_MILK','ml'),('DEMO61_MATCHA','g'),('DEMO61_TEA','g'),
      ('DEMO61_PEACH','g'),('DEMO61_ORANGE','ml'),('DEMO61_LEMONGRASS','g'),('DEMO61_WATER','ml'),
      ('DEMO61_PEARLS','g'),('DEMO61_JELLY','g'),('DEMO61_FOAM','ml')) v(code, unit) using (code)
    where not i.active or i.unit <> v.unit
  ) then
    raise exception 'Review inactive ingredients or incompatible units before importing the demo recipes';
  end if;

  for topping in select * from (values
    ('Trân châu', 5000, 'DEMO61_PEARLS', 30),
    ('Thạch cà phê', 5000, 'DEMO61_JELLY', 25),
    ('Kem sữa', 10000, 'DEMO61_FOAM', 25)
  ) as x(name, price, ingredient, quantity) loop
    insert into public.toppings(name, price) values(topping.name, topping.price)
    on conflict (name) do nothing returning id into topping_key;
    if topping_key is not null then
      insert into public.topping_recipe_items(topping_id, ingredient_id, quantity)
      select topping_key, i.id, topping.quantity from public.ingredients i where i.code = topping.ingredient;
    end if;
  end loop;

  for drink in select * from (values
    ('Cà phê','Cà phê sữa','Cà phê phin đậm vị quyện sữa đặc. Các mức đường chỉ áp dụng cho đường thêm, sữa đặc vẫn có đường.',
      '{"CF":25,"MILK":30,"DEMO61_WATER":55,"DEMO61_SUGAR":5}'::jsonb, array['Thạch cà phê','Kem sữa']),
    ('Cà phê','Bạc xỉu','Sữa tươi và sữa đặc điểm chút cà phê phin, béo dịu và thơm nhẹ.',
      '{"CF":12,"MILK":25,"DEMO61_FRESH_MILK":110,"DEMO61_WATER":30}'::jsonb, array['Thạch cà phê','Trân châu']),
    ('Matcha','Matcha Latte','Matcha đánh mịn cùng sữa tươi, vị trà xanh rõ và hậu vị dịu.',
      '{"DEMO61_MATCHA":3,"DEMO61_FRESH_MILK":140,"DEMO61_WATER":35,"DEMO61_SUGAR":12}'::jsonb, array['Trân châu','Kem sữa']),
    ('Trà','Trà đào cam sả','Trà đen ủ cùng sả, thêm nước cam và đào miếng.',
      '{"DEMO61_TEA":4,"DEMO61_PEACH":45,"DEMO61_ORANGE":35,"DEMO61_LEMONGRASS":8,"DEMO61_WATER":130,"DEMO61_SUGAR":16}'::jsonb, array['Trân châu'])
  ) as x(category, name, description, base_ingredients, toppings) loop
    select p.id into strict product_key from public.products p join public.categories c on c.id = p.category_id
    where c.name = drink.category and p.name = drink.name;

    update public.products set description = drink.description
      where id = product_key and nullif(btrim(description), '') is null;

    insert into public.product_toppings(product_id, topping_id)
    select product_key, t.id from public.toppings t where t.name = any(drink.toppings) and t.active
      and exists (select 1 from public.topping_recipe_items r where r.topping_id = t.id)
      and not exists (select 1 from public.topping_recipe_items r join public.ingredients i on i.id = r.ingredient_id
        where r.topping_id = t.id and not i.active)
    on conflict do nothing;

    for size_option in select * from (values ('S',0,1.00,150), ('M',5000,1.25,180), ('L',10000,1.50,210))
      as x(name, delta, factor, ice) loop
      insert into public.product_variants(product_id, name, price_delta)
      values (product_key, size_option.name, size_option.delta)
      on conflict (product_id, name) do nothing;

      select id into variant_key from public.product_variants
        where product_id = product_key and name = size_option.name and active;
      if variant_key is null or exists (select 1 from public.recipes where variant_id = variant_key) then
        continue;
      end if;
      insert into public.recipes(product_id, variant_id, version)
      values (product_key, variant_key, 1) on conflict do nothing returning id into recipe_key;
      if recipe_key is null then
        continue;
      end if;

      ingredients := drink.base_ingredients || jsonb_build_object('ICE', size_option.ice, 'CUP', 1, 'STRAW', 1);
      insert into public.recipe_items(recipe_id, ingredient_id, quantity)
      select recipe_key, i.id,
        entry.value::numeric * case when i.code in ('ICE','CUP','STRAW') then 1 else size_option.factor end
      from jsonb_each_text(ingredients) entry join public.ingredients i on i.code = entry.key;

      insert into coffee_private.recipe_customizations(recipe_id, ingredient_id, kind, choice, quantity)
      select recipe_key, ri.ingredient_id, x.kind, x.choice, ri.quantity * x.factor
      from (values
        ('DEMO61_SUGAR','sugar','NONE',0.00), ('DEMO61_SUGAR','sugar','PCT_30',0.30),
        ('DEMO61_SUGAR','sugar','PCT_50',0.50), ('DEMO61_SUGAR','sugar','PCT_70',0.70),
        ('DEMO61_SUGAR','sugar','PCT_100',1.00),
        ('ICE','ice','NONE',0.00), ('ICE','ice','LESS',0.50),
        ('ICE','ice','REGULAR',1.00), ('ICE','ice','MORE',1.20)
      ) x(code, kind, choice, factor)
      join public.ingredients i using (code)
      join public.recipe_items ri on ri.recipe_id = recipe_key and ri.ingredient_id = i.id;
    end loop;
  end loop;
end
$$;
