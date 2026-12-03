-- Run as the project database owner after Phase 3 migrations.
-- Replace the placeholder with the confirmed Auth user ID copied from the Dashboard.
do $$
declare
  admin_id constant uuid := '00000000-0000-0000-0000-000000000000';
  admin_name constant text := 'Quản trị viên';
begin
  lock table public.profiles in share row exclusive mode;

  if exists (select 1 from public.profiles where role = 'ADMIN') then
    raise exception 'An ADMIN profile already exists';
  end if;

  if not exists (
    select 1 from auth.users
    where id = admin_id and email_confirmed_at is not null and not is_anonymous
  ) then
    raise exception 'Choose an existing, confirmed email account from Supabase Auth';
  end if;

  insert into public.profiles (id, full_name, role, active)
  values (admin_id, admin_name, 'ADMIN', true);
end
$$;
