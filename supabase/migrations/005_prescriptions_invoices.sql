-- 005: prescriptions, invoices
create type invoice_status as enum ('UNPAID', 'PAID', 'REFUNDED', 'FAILED');

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  doctor_id uuid not null references public.profiles(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  diagnosis text not null,
  drugs jsonb not null,
  notes text not null default '',
  issued_at timestamptz not null default now(),
  pdf_url text
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments(id) on delete cascade,
  patient_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10,2) not null,
  status invoice_status not null default 'UNPAID',
  stripe_payment_intent_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index prescriptions_patient_idx on public.prescriptions (patient_id, issued_at desc);
create index prescriptions_doctor_idx on public.prescriptions (doctor_id, issued_at desc);
create index invoices_patient_idx on public.invoices (patient_id, status);
