-- Keep existing RPC signatures and execution grants. Extend their shared role check.
create or replace function coffee_private.require_menu_manager() returns void
language plpgsql set search_path = '' as $$
begin
  if (coffee_private.active_employee_role() in ('ADMIN', 'MANAGER')) is not true then
    raise exception 'Catalog management role required' using errcode = '42501';
  end if;
end
$$;

alter policy phase5_manager_menu_image_insert on storage.objects
with check (
  bucket_id = 'menu-images'
  and name ~ '^[a-f0-9-]{36}\.webp$'
  and (select coffee_private.active_employee_role()) in ('ADMIN', 'MANAGER')
);
