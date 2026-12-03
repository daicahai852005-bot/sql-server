-- A dedicated public bucket contains product imagery only.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 1048576, array['image/webp'])
on conflict (id) do nothing;

create policy phase5_manager_menu_image_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'menu-images'
  and name ~ '^[a-f0-9-]{36}\.webp$'
  and (select coffee_private.active_employee_role()) = 'MANAGER'
);
