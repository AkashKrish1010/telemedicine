-- 006: Software Testing Dashboard schema
create type test_priority as enum ('low', 'medium', 'high', 'critical');
create type test_case_type as enum ('functional', 'security', 'ui', 'api', 'performance', 'usability');
create type execution_status as enum ('NOT_RUN', 'PASS', 'FAIL', 'BLOCKED', 'SKIPPED');
create type defect_status as enum ('NEW', 'ASSIGNED', 'FIXED', 'VERIFIED', 'CLOSED', 'REJECTED');
create type defect_severity as enum ('trivial', 'minor', 'major', 'critical', 'blocker');
create type run_status as enum ('RUNNING', 'COMPLETED', 'PARTIAL');

create table public.test_suites (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.test_cases (
  id uuid primary key default gen_random_uuid(),
  suite_id uuid references public.test_suites(id) on delete set null,
  title text not null,
  module text not null,
  priority test_priority not null default 'medium',
  type test_case_type not null default 'functional',
  preconditions text not null default '',
  steps jsonb not null,
  expected_result text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.test_runs (
  id uuid primary key default gen_random_uuid(),
  suite_id uuid not null references public.test_suites(id) on delete cascade,
  run_by uuid references public.profiles(id) on delete set null,
  status run_status not null default 'RUNNING',
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.test_executions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.test_runs(id) on delete cascade,
  case_id uuid not null references public.test_cases(id) on delete cascade,
  status execution_status not null default 'NOT_RUN',
  actual_result text not null default '',
  evidence_url text,
  executed_by uuid references public.profiles(id) on delete set null,
  executed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, case_id)
);

create table public.defects (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid references public.test_executions(id) on delete set null,
  case_id uuid references public.test_cases(id) on delete set null,
  title text not null,
  description text not null,
  severity defect_severity not null default 'minor',
  priority test_priority not null default 'medium',
  status defect_status not null default 'NEW',
  steps_to_reproduce text not null default '',
  assigned_to uuid references public.profiles(id) on delete set null,
  screenshots jsonb not null default '[]'::jsonb,
  resolution_notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index test_cases_module_idx on public.test_cases (module);
create index test_executions_run_idx on public.test_executions (run_id);
create index defects_status_idx on public.defects (status);
