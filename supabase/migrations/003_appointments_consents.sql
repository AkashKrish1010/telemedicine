-- 003: appointments, consents
create type appointment_status as enum ('PENDING', 'CONFIRMED', 'IN_CONSULT', 'COMPLETED', 'CANCELLED', 'REJECTED');
create type consent_scope as enum ('ehr_full', 'consultation_only');

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  slot_start timestamptz not null,
  duration_minutes int not null default 30,
  status appointment_status not null default 'PENDING',
  reason text not null,
  meeting_id uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- Partial unique index: a doctor can only have ONE live appointment per slot.
-- Rows whose status becomes CANCELLED/REJECTED drop out of the index automatically,
-- freeing the slot for a new booking (handled in the API).
create unique index appointments_no_double_booking
  on public.appointments (doctor_id, slot_start)
  where status not in ('CANCELLED', 'REJECTED');

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles(id) on delete cascade,
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  scope consent_scope not null default 'ehr_full',
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (patient_id, doctor_id)
);

create index appointments_patient_idx on public.appointments (patient_id, slot_start desc);
create index appointments_doctor_idx on public.appointments (doctor_id, slot_start desc);
create index consents_patient_idx on public.consents (patient_id) where revoked_at is null;
create index consents_doctor_idx on public.consents (doctor_id) where revoked_at is null;
