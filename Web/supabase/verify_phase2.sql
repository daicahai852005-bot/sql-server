-- Read-only queries; run in SQL Editor after CLI migrations + seed.
select tablename, rowsecurity from pg_tables where schemaname='public' order by tablename;
select count(*) as demo_tables from public.dining_tables;
select name,base_price,active from public.products order by name;
select code,name,on_hand,reserved,avg_cost from public.ingredients order by code;
select sum(value) as opening_inventory_vnd from public.stock_movements where event_key like 'demo-opening:%';
select sum(round(2*ri.quantity*i.avg_cost)) as two_milk_coffees_cost from public.recipe_items ri join public.ingredients i on i.id=ri.ingredient_id join public.recipes r on r.id=ri.recipe_id join public.products p on p.id=r.product_id where p.name='Cà phê sữa' and r.active;
