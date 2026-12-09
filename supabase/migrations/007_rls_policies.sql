-- 007: Row Level Security (defence in depth under the API's RBAC)
alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_schedules enable row level security;
alter table public.appointments enable row level security;
alter table public.consents enable row level security;
alter table public.vitals enable row level security;
alter table public.conditions enable row level security;
alter table public.allergies enable row level security;
alter table public.lab_results enable row level security;
alter table public.medications enable row level security;
alter table public.ehr_records enable row level security;
alter table public.prescriptions enable row level security;
alter table public.invoices enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.test_suites enable row level security;
alter table public.test_cases enable row level security;
alter table public.test_runs enable row level security;
alter table public.test_executions enable row level security;
alter table public.defects enable row level security;

-- Helper: current user's role
create or replace function public.my_role()
returns user_role language sql stable security definer as $$
  select role from public.profiles where id = auth.uid();
$$;

-- profiles: self-read; admin reads all
create policy profiles_self_read on public.profiles for select
  using (id = auth.uid() or public.my_role() = 'admin');

-- appointments: participants can see their own
create policy appointments_participant_read on public.appointments for select
  using (patient_id = auth.uid() or doctor_id = auth.uid() or public.my_role() = 'admin');

-- EHR tables: patient reads own; doctor requires an active consent row; admin all
create or replace function public.has_consent(pid uuid)
returns boolean language sql stable as $$
  select exists (
    select 1 from public.consents
    where patient_id = pid
      and doctor_id = auth.uid()
      and revoked_at is null
  );
$$;

create policy vitals_read on public.vitals for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy conditions_read on public.conditions for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy allergies_read on public.allergies for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy labs_read on public.lab_results for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy medications_read on public.medications for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy ehr_records_read on public.ehr_records for select
  using (patient_id = auth.uid() or public.has_consent(patient_id) or public.my_role() = 'admin');
create policy patients_self_read on public.patients for select
  using (id = auth.uid() or public.has_consent(id) or public.my_role() = 'admin');

-- consents: patient manages own; doctor sees consents granted to them
create policy consents_read on public.consents for select
  using (patient_id = auth.uid() or doctor_id = auth.uid() or public.my_role() = 'admin');
create policy consents_write on public.consents for insert
  with check (patient_id = auth.uid());
create policy consents_update on public.consents for update
  using (patient_id = auth.uid());

-- doctors: anyone may list approved doctors; admin sees all
create policy doctors_public_read on public.doctors for select
  using (approval_status = 'APPROVED' or public.my_role() = 'admin');

-- prescriptions: participant or admin
create policy prescriptions_read on public.prescriptions for select
  using (patient_id = auth.uid() or doctor_id = auth.uid() or public.my_role() = 'admin');

-- invoices: owner or admin
create policy invoices_read on public.invoices for select
  using (patient_id = auth.uid() or public.my_role() = 'admin');

-- notifications: own
create policy notifications_read on public.notifications for select
  using (user_id = auth.uid());

-- audit_logs: admin read-only (insert happens via service role)
create policy audit_admin_read on public.audit_logs for select
  using (public.my_role() = 'admin');

-- testing.*: admin only (the tester capability lives on the admin role)
create policy suites_admin on public.test_suites for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy cases_admin on public.test_cases for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy runs_admin on public.test_runs for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy executions_admin on public.test_executions for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy defects_admin on public.defects for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
