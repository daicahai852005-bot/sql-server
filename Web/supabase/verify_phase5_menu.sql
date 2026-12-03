-- Read-only check of the catalog, including products hidden from the public menu.
select
  c.name as category,
  p.name as product,
  c.active as category_active,
  p.active as product_active,
  p.available as serving_enabled,
  p.base_price,
  case
    when p.image_url is null then 'missing'
    when p.image_url in (
      '/images/hien/ca-phe-sua.webp', '/images/hien/bac-xiu.webp',
      '/images/hien/matcha-latte.webp', '/images/hien/tra-dao.webp'
    ) then p.image_url
    else 'custom'
  end as image,
  exists (
    select 1
    from public.recipes r
    join public.recipe_items ri on ri.recipe_id = r.id
    join public.ingredients i on i.id = ri.ingredient_id
    where r.product_id = p.id and r.active
      and (r.variant_id is null or exists (
        select 1 from public.product_variants v
        where v.id = r.variant_id and v.product_id = p.id and v.active
      ))
    group by r.id
    having bool_and(i.active)
  ) as has_valid_recipe
from public.products p
join public.categories c on c.id = p.category_id
order by c.name, p.name;
