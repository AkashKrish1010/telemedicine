/**
 * One-time local database setup:
 *  1. Creates Supabase-compatible roles (anon, authenticated, service_role)
 *  2. Creates the `auth` schema + auth.users table + auth.uid() function
 *     (local stand-in for Supabase GoTrue's schema)
 *  3. Applies all migrations from supabase/migrations in order
 */
import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const MIGRATIONS_DIR = path.resolve('supabase/migrations');

const AUTH_SCHEMA_SQL = `
create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  encrypted_password text,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  raw_app_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- auth.uid(): reads the JWT "sub" claim that PostgREST injects per request
create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
`;

const ROLES_SQL = `
do $$ begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;
`;

async function main() {
  const client = new Client({
    host: '127.0.0.1',
    port: 5433,
    user: 'postgres',
    password: 'postgres',
    database: 'mediconnect',
  });
  await client.connect();

  console.log('Creating roles…');
  await client.query(ROLES_SQL);

  console.log('Creating auth schema…');
  await client.query(AUTH_SCHEMA_SQL);

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const file of files) {
    const sql = readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    console.log(`Applying ${file}…`);
    try {
      await client.query(sql);
    } catch (err) {
      console.error(`✗ ${file}:`, (err as Error).message);
      throw err;
    }
  }

  // Grants so PostgREST roles can work with the public schema
  await client.query(`
    grant usage on schema public to anon, authenticated, service_role;
    grant select, insert, update, delete on all tables in schema public to service_role;
    grant select, insert, update, delete on all tables in schema public to authenticated;
    grant select on all tables in schema public to anon;
    grant usage, select on all sequences in schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant select, insert, update, delete on tables to service_role, authenticated;
    alter default privileges in schema public grant select on tables to anon;
  `);

  const { rows } = await client.query(
    `select table_schema, count(*) as tables from information_schema.tables
     where table_schema in ('public','auth') group by table_schema`,
  );
  console.log('Database contents:', rows);
  await client.end();
  console.log('Setup complete.');
}

main().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
