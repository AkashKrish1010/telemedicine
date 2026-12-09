-- 002: patients, doctors, schedules
create type doctor_approval as enum ('PENDING', 'APPROVED', 'REJECTED');
create type gender as enum ('male', 'female', 'other', 'prefer_not_to_say');
create type blood_type as enum ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown');

create table public.patients (
  id uuid primary key references public.profiles(id) on delete cascade,
  date_of_birth date not null,
  gender gender not null,
  blood_type blood_type not null default 'unknown',
  created_at timestamptz not null default now()
);

create table public.doctors (
  id uuid primary key references public.profiles(id) on delete cascade,
  specialization text not null,
  license_number text not null unique,
  years_experience int not null default 0,
  consult_fee numeric(10,2) not null default 500,
  bio text not null default '',
  approval_status doctor_approval not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table public.doctor_schedules (
  id bigint generated always as identity primary key,
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  unique (doctor_id, day_of_week, start_time)
);

create index doctors_approval_idx on public.doctors (approval_status);
create index schedules_doctor_idx on public.doctor_schedules (doctor_id);
