-- 004: EHR tables (append-only design: no destructive updates)
create type allergy_severity as enum ('mild', 'moderate', 'severe');
create type clinical_status as enum ('active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved');

create table public.vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  weight_kg numeric(5,1),
  height_cm numeric(5,1),
  bp_systolic int check (bp_systolic between 50 and 300),
  bp_diastolic int check (bp_diastolic between 30 and 200),
  pulse int check (pulse between 20 and 250),
  temp_c numeric(4,1) check (temp_c between 30 and 45),
  spo2 int check (spo2 between 50 and 100),
  recorded_at timestamptz not null default now()
);

create table public.conditions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  code text not null,
  description text not null,
  clinical_status clinical_status not null default 'active',
  onset_date date not null,
  created_at timestamptz not null default now()
);

create table public.allergies (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  substance text not null,
  reaction text not null,
  severity allergy_severity not null default 'moderate',
  created_at timestamptz not null default now()
);

create table public.lab_results (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  test_name text not null,
  result_value text not null,
  unit text,
  reference_range text,
  collected_at timestamptz not null default now()
);

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  drug_name text not null,
  dosage text not null,
  frequency text not null,
  start_date date not null,
  end_date date,
  created_at timestamptz not null default now()
);

create table public.ehr_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  doctor_id uuid references public.profiles(id) on delete set null,
  record_type text not null,
  payload jsonb not null,
  fhir_resource jsonb,
  created_at timestamptz not null default now()
);

create index vitals_patient_idx on public.vitals (patient_id, recorded_at desc);
create index conditions_patient_idx on public.conditions (patient_id);
create index labs_patient_idx on public.lab_results (patient_id, collected_at desc);
create index ehr_records_patient_idx on public.ehr_records (patient_id, created_at desc);
