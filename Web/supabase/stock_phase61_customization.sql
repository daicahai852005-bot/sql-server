-- Development stock for Phase 6.1. Post once after seed_phase61_customization.sql.
-- Model an unpaid purchase. Quantities and prices are illustrative academic data.
do $$
declare
  receipt_key uuid;
  supplier_key uuid;
  posted_time timestamptz := statement_timestamp();
  sample constant jsonb := '[
    {"code":"DEMO61_SUGAR","qty":1000,"cost":30},
    {"code":"DEMO61_FRESH_MILK","qty":2500,"cost":36},
    {"code":"DEMO61_MATCHA","qty":100,"cost":900},
    {"code":"DEMO61_TEA","qty":100,"cost":180},
    {"code":"DEMO61_PEACH","qty":1000,"cost":115},
    {"code":"DEMO61_ORANGE","qty":1000,"cost":45},
    {"code":"DEMO61_LEMONGRASS","qty":250,"cost":35},
    {"code":"DEMO61_WATER","qty":4000,"cost":1},
    {"code":"DEMO61_PEARLS","qty":1200,"cost":65},
    {"code":"DEMO61_JELLY","qty":1000,"cost":75},
    {"code":"DEMO61_FOAM","qty":1000,"cost":100}
  ]';
begin
  select id into strict supplier_key from public.suppliers where code = 'DEMO-NCC' and active;

  -- Use the same lock ordering as customer reservations.
  perform i.id from public.ingredients i
  join jsonb_to_recordset(sample) s(code text) using (code)
  order by i.id for update of i;
  if (
    select count(*) from public.ingredients i
    join jsonb_to_recordset(sample) s(code text) using (code)
    where i.active
  ) <> jsonb_array_length(sample) then
    raise exception 'Phase 6.1 demo ingredients are missing or inactive';
  end if;

  insert into public.purchase_receipts(code, supplier_id, status, posted_at, total)
  select 'DEMO61-RESTOCK', supplier_key, 'POSTED', posted_time, sum(round(qty * cost))::bigint
  from jsonb_to_recordset(sample) s(qty numeric, cost numeric)
  on conflict (code) do nothing returning id into receipt_key;
  if receipt_key is null then
    return;
  end if;

  insert into public.purchase_items(receipt_id, ingredient_id, qty, unit_cost)
  select receipt_key, i.id, s.qty, s.cost
  from public.ingredients i
  join jsonb_to_recordset(sample) s(code text, qty numeric, cost numeric) using (code);

  insert into public.stock_movements(
    ingredient_id, type, qty_signed, unit_cost_snapshot, receipt_id, posted_at, event_key, reason
  )
  select ingredient_id, 'IN', qty, unit_cost, receipt_id, posted_time,
    'demo61-restock:' || ingredient_id, 'Nhập kho minh họa Phase 6.1'
  from public.purchase_items where receipt_id = receipt_key;

  update public.ingredients i
  set on_hand = i.on_hand + item.qty,
      avg_cost = (i.on_hand * i.avg_cost + item.line_total) / (i.on_hand + item.qty)
  from public.purchase_items item
  where item.receipt_id = receipt_key and item.ingredient_id = i.id;
end
$$;
