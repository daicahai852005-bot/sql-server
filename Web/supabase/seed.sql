-- Demo data only; run on a dedicated development database. Re-running does not reset stock.
do $$
declare c uuid; p uuid; r uuid; s uuid; receipt uuid;
begin
 insert into public.dining_tables(code) select 'B' || lpad(n::text,2,'0') from generate_series(1,10) n on conflict(code) do nothing;
 insert into public.categories(name) values ('Cà phê'),('Trà'),('Matcha') on conflict(name) do nothing;
 insert into public.products(category_id,name,base_price)
 select id,'Cà phê sữa',35000 from public.categories where name='Cà phê' on conflict(category_id,name) do nothing;
 insert into public.products(category_id,name,base_price,active)
 select id,'Bạc xỉu',40000,false from public.categories where name='Cà phê' on conflict(category_id,name) do nothing;
 insert into public.products(category_id,name,base_price,active)
 select id,'Matcha Latte',45000,false from public.categories where name='Matcha' on conflict(category_id,name) do nothing;
 insert into public.products(category_id,name,base_price,active)
 select id,'Trà đào cam sả',50000,false from public.categories where name='Trà' on conflict(category_id,name) do nothing;
 insert into public.suppliers(code,name) values('DEMO-NCC','Nhà cung cấp mẫu') on conflict(code) do nothing;
 select id into s from public.suppliers where code='DEMO-NCC';
 insert into public.ingredients(code,name,unit,reorder_level) values
 ('CF','Cà phê','g',100),('MILK','Sữa đặc','ml',100),('ICE','Đá','g',300),('CUP','Ly','piece',10),('STRAW','Ống hút','piece',10) on conflict(code) do nothing;
 select id into p from public.products where name='Cà phê sữa';
 insert into public.recipes(product_id,version) values(p,1) on conflict(product_id,variant_id,version) do nothing;
 select id into r from public.recipes where product_id=p and variant_id is null and version=1;
 insert into public.recipe_items(recipe_id,ingredient_id,quantity)
 select r,i.id,x.qty from (values ('CF',25),('MILK',30),('ICE',150),('CUP',1),('STRAW',1)) x(code,qty) join public.ingredients i using(code)
 on conflict(recipe_id,ingredient_id) do nothing;
 -- Opening inventory represented by a posted purchase, not sales expense.
 insert into public.purchase_receipts(code,supplier_id,status,posted_at,total)
 values('DEMO-OPENING',s,'POSTED',now(),560000) on conflict(code) do nothing returning id into receipt;
 if receipt is not null then
 insert into public.purchase_items(receipt_id,ingredient_id,qty,unit_cost)
 select receipt,i.id,x.qty,x.cost from (values ('CF',1000,200::numeric),('MILK',1000,100),('ICE',3000,3.33333333),('CUP',100,2000),('STRAW',100,500)) x(code,qty,cost) join public.ingredients i using(code);
 insert into public.stock_movements(ingredient_id,type,qty_signed,unit_cost_snapshot,receipt_id,event_key)
 select ingredient_id,'IN',qty,unit_cost,receipt,'demo-opening:'||ingredient_id from public.purchase_items where receipt_id=receipt;
 update public.ingredients i set on_hand=i.on_hand+pi.qty,avg_cost=(i.on_hand*i.avg_cost+pi.qty*pi.unit_cost)/(i.on_hand+pi.qty)
 from public.purchase_items pi where pi.receipt_id=receipt and i.id=pi.ingredient_id;
 end if;
end $$;
