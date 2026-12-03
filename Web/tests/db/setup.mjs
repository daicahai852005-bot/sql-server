import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

export async function applyTestMigrations(execute) {
  // Emulate the Supabase-managed Auth and Storage schemas.
  await execute(`
      create schema auth;
      create table auth.users (
        id uuid primary key,
        email_confirmed_at timestamptz,
        is_anonymous boolean not null default false
      );
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      -- Managed Supabase Storage tables used by the Phase 5 migration.
      create schema storage;
      create table storage.buckets(id text primary key, name text not null, public boolean,
        file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),
        bucket_id text references storage.buckets(id), name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant insert on storage.objects to authenticated;
      grant usage on schema auth to anon, authenticated;
      create function auth.jwt() returns jsonb language sql stable as $$
        select nullif(current_setting('request.jwt.claims', true), '')::jsonb
      $$;
      create function auth.uid() returns uuid language sql stable as $$
        select (auth.jwt() ->> 'sub')::uuid
      $$;
  `);

  const migrations = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(migrations).filter((file) => file.endsWith(".sql")).sort()) {
    await execute(readFileSync(new URL(file, migrations), "utf8"));
  }
}

export async function migratedTestDatabase() {
  const db = new PGlite();
  try {
    await applyTestMigrations((sql) => db.exec(sql));
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}
