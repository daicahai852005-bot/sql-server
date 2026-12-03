-- Run as the project database operator after applying the Phase 6 migration.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('hien-phase6-release-expired-orders', '* * * * *',
  'select public.phase6_release_expired(100)');
