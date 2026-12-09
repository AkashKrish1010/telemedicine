-- 001: profiles linked to auth.users, role enum, audit_logs, notifications
create type user_role as enum ('patient', 'doctor', 'admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role user_role not null,
  display_name text not null,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- Audit log: append-only. No UPDATE/DELETE grant to any Postgres role.
create table public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  role text,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now()
);
revoke update, delete on public.audit_logs from anon, authenticated, service_role;

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index audit_logs_occurred_at_idx on public.audit_logs (occurred_at desc);
create index audit_logs_action_idx on public.audit_logs (action);
create index notifications_user_idx on public.notifications (user_id, read);
