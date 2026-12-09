/**
 * Seed script — creates the demo dataset (all synthetic) plus a starter
 * test suite for the Software Testing Dashboard.
 *
 * Usage:
 *   1. Copy .env.example to .env and fill in SUPABASE_URL / keys
 *   2. Run the migrations in supabase/migrations against your project
 *      (SQL Editor paste or `supabase db push`)
 *   3   npx tsx scripts/seed.ts
 */
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';

const url = process.env.SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.');
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

const PASSWORD = 'Test1234';

async function mkUser(opts: {
  email: string; name: string; role: 'patient' | 'doctor' | 'admin'; phone: string;
  extra?: Record<string, unknown>;
}) {
  let { data, error } = await db.auth.admin.createUser({
    email: opts.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: opts.name, role: opts.role },
  });
  if (error?.message.includes('already')) {
    // Remove the stale auth user and retry
    const { data: list } = await db.auth.admin.listUsers();
    const existing = (list?.users ?? []).find((u: { email?: string }) => u.email === opts.email);
    if (existing) await db.auth.admin.deleteUser(existing.id);
    const retry = await db.auth.admin.createUser({
      email: opts.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: opts.name, role: opts.role },
    });
    data = retry.data;
    error = retry.error;
  }
  if (error) throw error;
  const id = data.user.id;
  const { error: pErr } = await db.from('profiles').insert({
    id, email: opts.email, role: opts.role, display_name: opts.name, phone: opts.phone,
  });
  if (pErr) throw pErr;
  return id;
}

async function main() {
  console.log('Seeding synthetic dataset…');

  // Clear the demo rows from any previous seed run (idempotent re-seeding)
  await db.from('test_executions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('test_runs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('defects').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('test_cases').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('test_suites').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('invoices').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('prescriptions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('appointments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('vitals').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('conditions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('allergies').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('lab_results').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('medications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('ehr_records').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('consents').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await db.from('audit_logs').delete().gt('id', '0');
  // Users with .test emails from prior runs
  const { data: oldProfiles } = await db.from('profiles').select('id, email').like('email', '%mediconnect.test');
  for (const p of oldProfiles ?? []) {
    if (p.email?.endsWith('mediconnect.test')) await db.auth.admin.deleteUser(p.id).catch(() => {});
  }
  await db.from('profiles').delete().like('email', '%mediconnect.test');


  // ── Admin ──
  const adminId = await mkUser({
    email: 'admin@mediconnect.test', name: 'System Administrator', role: 'admin', phone: '+91 9000000001',
  });

  // ── Doctors ──
  const doctors = [
    { email: 'mehta@mediconnect.test', name: 'Anjali Mehta', spec: 'Cardiology', lic: 'MCI-CARD-44101', yrs: 12, fee: 800, bio: 'Interventional cardiologist focused on preventive heart care.' },
    { email: 'rao@mediconnect.test', name: 'Vikram Rao', spec: 'General Medicine', lic: 'MCI-GEN-55023', yrs: 8, fee: 500, bio: 'Family medicine with a focus on diabetes and hypertension.' },
    { email: 'iyer@mediconnect.test', name: 'Lakshmi Iyer', spec: 'Dermatology', lic: 'MCI-DERM-33087', yrs: 6, fee: 600, bio: 'Clinical and cosmetic dermatology.' },
  ];
  const doctorIds: Record<string, string> = {};
  for (const d of doctors) {
    const id = await mkUser({ email: d.email, name: `Dr. ${d.name}`, role: 'doctor', phone: '+91 9000000010' });
    doctorIds[d.email] = id;
    await db.from('doctors').upsert({
      id, specialization: d.spec, license_number: d.lic,
      years_experience: d.yrs, consult_fee: d.fee, bio: d.bio, approval_status: 'APPROVED',
    });
    // Weekday 9–17 schedule
    const rows = [1, 2, 3, 4, 5].map((day) => ({
      doctor_id: id, day_of_week: day, start_time: '09:00', end_time: '17:00', is_active: true,
    }));
    await db.from('doctor_schedules').upsert(rows, { onConflict: 'doctor_id,day_of_week,start_time' });
  }

  // A pending doctor for the admin-approval demo
  const pendingId = await mkUser({
    email: 'khan@mediconnect.test', name: 'Dr. Imran Khan', role: 'doctor', phone: '+91 9000000020',
  });
  await db.from('doctors').upsert({
    id: pendingId, specialization: 'Pediatrics', license_number: 'MCI-PED-77012',
    years_experience: 4, consult_fee: 450, bio: 'Awaiting verification.', approval_status: 'PENDING',
  });

  // ── Patients (synthetic) ──
  const patients = [
    { email: 'priya.sharma@mediconnect.test', name: 'Priya Sharma', dob: '1992-04-15', gender: 'female', blood: 'B+' },
    { email: 'arjun.patel@mediconnect.test', name: 'Arjun Patel', dob: '1985-11-02', gender: 'male', blood: 'O+' },
    { email: 'sunita.nair@mediconnect.test', name: 'Sunita Nair', dob: '1978-06-23', gender: 'female', blood: 'A-' },
    { email: 'rahul.verma@mediconnect.test', name: 'Rahul Verma', dob: '1999-01-30', gender: 'male', blood: 'AB+' },
    { email: 'fatima.sheikh@mediconnect.test', name: 'Fatima Sheikh', dob: '1970-09-09', gender: 'female', blood: 'B-' },
    { email: 'deepak.kumar@mediconnect.test', name: 'Deepak Kumar', dob: '1988-03-17', gender: 'male', blood: 'O-' },
  ];
  const patientIds: Record<string, string> = {};
  for (const [i, p] of patients.entries()) {
    const id = await mkUser({
      email: p.email, name: p.name, role: 'patient', phone: `+91 98000000${10 + i}`,
    });
    patientIds[p.email] = id;
    await db.from('patients').upsert({
      id, date_of_birth: p.dob, gender: p.gender, blood_type: p.blood,
    });
  }

  // ── Consents (first 4 patients → Dr. Mehta, 2 → Dr. Rao) ──
  const consentPairs: Array<[string, string]> = [
    ['priya.sharma@mediconnect.test', 'mehta@mediconnect.test'],
    ['arjun.patel@mediconnect.test', 'mehta@mediconnect.test'],
    ['sunita.nair@mediconnect.test', 'mehta@mediconnect.test'],
    ['rahul.verma@mediconnect.test', 'mehta@mediconnect.test'],
    ['priya.sharma@mediconnect.test', 'rao@mediconnect.test'],
    ['deepak.kumar@mediconnect.test', 'rao@mediconnect.test'],
  ];
  for (const [pat, doc] of consentPairs) {
    await db.from('consents').upsert(
      { patient_id: patientIds[pat], doctor_id: doctorIds[doc], scope: 'ehr_full' },
      { onConflict: 'patient_id,doctor_id' },
    );
  }

  // ── EHR data for consented patients ──
  const vitals = [
    { patient: 'priya.sharma@mediconnect.test', bp_systolic: 128, bp_diastolic: 84, pulse: 76, spo2: 98, temp_c: 36.8, weight_kg: 62, height_cm: 165 },
    { patient: 'arjun.patel@mediconnect.test', bp_systolic: 142, bp_diastolic: 92, pulse: 88, spo2: 96, temp_c: 37.1, weight_kg: 84, height_cm: 178 },
    { patient: 'sunita.nair@mediconnect.test', bp_systolic: 118, bp_diastolic: 76, pulse: 72, spo2: 99, temp_c: 36.5, weight_kg: 58, height_cm: 158 },
  ];
  for (const v of vitals) {
    await db.from('vitals').insert({
      patient_id: patientIds[v.patient], doctor_id: doctorIds['mehta@mediconnect.test'],
      bp_systolic: v.bp_systolic, bp_diastolic: v.bp_diastolic, pulse: v.pulse,
      spo2: v.spo2, temp_c: v.temp_c, weight_kg: v.weight_kg, height_cm: v.height_cm,
    });
  }
  await db.from('conditions').insert([
    { patient_id: patientIds['arjun.patel@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], code: 'I10', description: 'Essential hypertension', clinical_status: 'active', onset_date: '2023-02-10' },
    { patient_id: patientIds['arjun.patel@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], code: 'E11.9', description: 'Type 2 diabetes mellitus', clinical_status: 'active', onset_date: '2022-08-01' },
    { patient_id: patientIds['sunita.nair@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], code: 'E03.9', description: 'Hypothyroidism', clinical_status: 'active', onset_date: '2020-05-14' },
  ]);
  await db.from('allergies').insert([
    { patient_id: patientIds['priya.sharma@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], substance: 'Penicillin', reaction: 'Skin rash', severity: 'moderate' },
    { patient_id: patientIds['rahul.verma@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], substance: 'Peanuts', reaction: 'Anaphylaxis', severity: 'severe' },
  ]);
  await db.from('lab_results').insert([
    { patient_id: patientIds['arjun.patel@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], test_name: 'HbA1c', result_value: '7.8', unit: '%', reference_range: '4.0–5.6' },
    { patient_id: patientIds['arjun.patel@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], test_name: 'LDL cholesterol', result_value: '158', unit: 'mg/dL', reference_range: '< 100' },
    { patient_id: patientIds['sunita.nair@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], test_name: 'TSH', result_value: '6.4', unit: 'mIU/L', reference_range: '0.4–4.0' },
  ]);
  await db.from('medications').insert([
    { patient_id: patientIds['arjun.patel@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], drug_name: 'Amlodipine 5mg', dosage: '1 tablet', frequency: 'once daily', start_date: '2023-02-15' },
    { patient_id: patientIds['sunita.nair@mediconnect.test'], doctor_id: doctorIds['mehta@mediconnect.test'], drug_name: 'Levothyroxine 50mcg', dosage: '1 tablet', frequency: 'once daily (morning)', start_date: '2020-06-01' },
  ]);

  // ── One completed consultation chain: appointment → prescription → paid invoice ──
  const { data: appt, error: apptErr } = await db.from('appointments').insert({
    patient_id: patientIds['priya.sharma@mediconnect.test'],
    doctor_id: doctorIds['mehta@mediconnect.test'],
    slot_start: new Date(Date.now() - 86400000 * 3).toISOString(), // 3 days ago
    status: 'COMPLETED',
    reason: 'Annual heart check-up',
    meeting_id: randomUUID(),
  }).select().single();
  if (apptErr) throw apptErr;

  await db.from('prescriptions').insert({
    appointment_id: appt.id, doctor_id: doctorIds['mehta@mediconnect.test'],
    patient_id: patientIds['priya.sharma@mediconnect.test'],
    diagnosis: 'Stable sinus tachycardia, no intervention required',
    drugs: [
      { drugName: 'Metoprolol 25mg', dosage: '1 tablet', frequency: 'twice daily', durationDays: 30, instructions: 'after meals' },
    ],
    notes: 'Review after 30 days. Continue lifestyle modifications.',
  });
  await db.from('invoices').upsert({
    appointment_id: appt.id, patient_id: patientIds['priya.sharma@mediconnect.test'],
    amount: 800, status: 'PAID', paid_at: new Date().toISOString(),
    stripe_payment_intent_id: `pi_sandbox_${Date.now()}`,
  }, { onConflict: 'appointment_id' });

  // A pending appointment for the doctor dashboard demo
  await db.from('appointments').insert({
    patient_id: patientIds['arjun.patel@mediconnect.test'],
    doctor_id: doctorIds['mehta@mediconnect.test'],
    slot_start: new Date(Date.now() + 86400000).toISOString(),
    status: 'PENDING',
    reason: 'Blood pressure follow-up',
    meeting_id: randomUUID(),
  });

  // ── Audit trail sample ──
  await db.from('audit_logs').insert([
    { user_id: adminId, role: 'admin', action: 'ADMIN_ACTION', resource_type: 'seed', metadata: { note: 'Synthetic dataset loaded' } },
    { user_id: doctorIds['mehta@mediconnect.test'], role: 'doctor', action: 'EHR_READ', resource_type: 'patient_ehr', resource_id: patientIds['priya.sharma@mediconnect.test'], metadata: { allowed: true } },
  ]);

  // ── Starter test suite for the Testing Dashboard ──
  const { data: suite } = await db.from('test_suites').insert({
    name: 'Release 1.0 — Regression',
    description: 'Core flows across all modules (starter seed; extend via the UI)',
    created_by: adminId,
  }).select().single();

  const t = (title: string, module: string, priority: string, type: string, pre: string, steps: string[], expected: string) => ({
    suite_id: suite.id, title, module, priority, type,
    preconditions: pre, steps, expected_result: expected, created_by: adminId,
  });

  const cases = [
    t('Patient registers with valid details', 'auth', 'critical', 'functional', 'Patient registration page reachable', ['Open /register/patient', 'Fill valid details', 'Submit'], 'Account created and success message shown; user can log in'),
    t('Patient login with wrong password is rejected', 'auth', 'high', 'security', 'Patient account exists', ['Open /login', 'Enter valid email + wrong password', 'Submit'], 'Error shown, no session created, LOGIN_FAILED audit entry written'),
    t('Doctor cannot login before admin approval', 'rbac', 'critical', 'security', 'Doctor registered, status PENDING', ['Open /login', 'Enter doctor credentials', 'Submit'], 'Login rejected with approval-pending message'),
    t('Doctor registration requires license number', 'auth', 'medium', 'functional', 'Doctor registration page open', ['Leave license number empty', 'Submit form'], 'Validation error shown, no request sent'),
    t('Patient can book an available slot', 'appointments', 'critical', 'functional', 'Patient logged in; approved doctor exists', ['Open Appointments', 'Pick doctor and slot', 'Submit reason and book'], 'Appointment appears with status PENDING'),
    t('Double-booking the same slot is blocked', 'appointments', 'high', 'functional', 'Two patient sessions; same slot', ['Book slot from session A', 'Book same slot from session B'], 'Second booking rejected with slot-unavailable error'),
    t('Patient can cancel a pending appointment', 'appointments', 'medium', 'functional', 'Patient has pending appointment', ['Open appointments list', 'Click Cancel'], 'Status becomes CANCELLED; doctor notified'),
    t('Doctor can accept then complete consultation', 'appointments', 'high', 'functional', 'Doctor logged in; pending request exists', ['Accept', 'Start', 'Complete'], 'Status transitions PENDING→CONFIRMED→IN_CONSULT→COMPLETED'),
    t('Granting consent enables doctor EHR access', 'consent', 'critical', 'security', 'Patient and approved doctor', ['Patient grants consent', 'Doctor opens patient record'], 'Doctor sees EHR; EHR_READ logged as allowed'),
    t('Revoking consent blocks doctor EHR access', 'consent', 'critical', 'security', 'Active consent exists', ['Patient revokes', 'Doctor opens patient record'], '403 with consent message; audit shows denied read'),
    t('EHR read without login returns 401', 'ehr', 'high', 'api', 'Known patient id', ['GET /api/ehr/:id without token'], '401 Unauthorized'),
    t('Prescription issued after completed consultation', 'prescriptions', 'critical', 'functional', 'Doctor logged in; completed appointment with consent', ['Open Issue prescription', 'Fill diagnosis and drugs', 'Submit'], 'Prescription stored; PDF downloadable by patient'),
    t('Prescription blocked without consent', 'prescriptions', 'high', 'security', 'Consent revoked', ['Issue prescription'], '403 consent required'),
    t('Invoice paid in sandbox marks PAID', 'payments', 'high', 'functional', 'UNPAID invoice exists', ['Open billing', 'Click Pay (test)', 'Confirm'], 'Invoice status PAID; PAYMENT_COMPLETED audit entry'),
    t('FHIR Patient resource is valid R4', 'fhir', 'high', 'api', 'Patient exists', ['GET /api/fhir/Patient/:id with valid token'], 'JSON with resourceType=Patient and required fields'),
    t('FHIR bundle export requires consent', 'fhir', 'high', 'security', 'Doctor without consent', ['GET /api/fhir/Bundle/:patientId'], '403; FHIR_EXPORT audit denied'),
    t('Admin can approve pending doctor', 'rbac', 'critical', 'functional', 'Admin logged in; pending doctor', ['Open Doctor approvals', 'Approve'], 'Doctor status APPROVED; doctor can log in'),
    t('Patient cannot access admin routes', 'rbac', 'critical', 'security', 'Patient logged in', ['Navigate to /admin'], 'Redirected to patient dashboard; API returns 403'),
    t('Audit log records login events', 'audit', 'high', 'functional', 'Admin logged in', ['Filter audit logs by LOGIN'], 'Entries with user, role, timestamp'),
    t('Test case creation persists to database', 'testing-dashboard', 'high', 'functional', 'Admin on testing dashboard', ['Create case', 'Reload page'], 'Case listed after reload (DB persistence)'),
    t('Defect lifecycle NEW→CLOSED', 'defects', 'medium', 'functional', 'Admin on testing dashboard', ['Log defect', 'Move through statuses'], 'Status transitions persisted; open-defect count updates'),
    t('Appointment form validation on mobile', 'ui', 'medium', 'usability', 'Mobile viewport', ['Open booking on 375px width'], 'Layout responsive, all controls usable'),
    t('Dashboard overview shows live pass rate', 'testing-dashboard', 'high', 'functional', 'Executions exist', ['Open testing overview'], 'Pass rate equals DB computed value, not hardcoded'),
    t('Video room restricted to linked users', 'video', 'critical', 'security', 'Appointment in IN_CONSULT', ['Unrelated user opens consultation URL'], 'Access denied'),
    t('Consultation page loads for both participants', 'video', 'high', 'functional', 'CONFIRMED appointment', ['Both users open consultation'], 'Both can join the video call'),
    t('Audit logs are immutable', 'audit', 'high', 'security', 'Rows exist in audit_logs', ['Attempt SQL UPDATE on audit_logs via anon key'], 'Update rejected (no UPDATE grant)'),
    t('Role shows in audit for every mutating API call', 'audit', 'medium', 'api', 'Any authenticated action', ['Book appointment', 'Check audit log'], 'APPOINTMENT_BOOKED entry with correct role'),
    t('EHR vitals reject systolic < diastolic', 'ehr', 'medium', 'api', 'Doctor with consent', ['POST vitals with systolic 90, diastolic 140'], '400 validation error'),
    t('Landing page renders call-to-action', 'ui', 'low', 'ui', 'Fresh browser', ['Open /'], 'Register buttons visible and clickable'),
    t('Session persists across refresh', 'auth', 'medium', 'functional', 'Logged in', ['Reload page'], 'User stays logged in'),
  ];

  const { data: insertedCases, error: casesErr } = await db.from('test_cases').insert(cases).select();
  if (casesErr) {
    console.error('test_cases insert failed:', casesErr.message, JSON.stringify(casesErr.details ?? ''));
    throw casesErr;
  }
  console.log(`Inserted ${insertedCases?.length} test cases.`);

  // One executed run: first 18 pass, one fails, one blocked
  const { data: run } = await db.from('test_runs').insert({
    suite_id: suite.id, run_by: adminId, status: 'COMPLETED', completed_at: new Date().toISOString(),
  }).select().single();

  const statuses = insertedCases!.map((c, i) => {
    if (i === 5) return { status: 'FAIL', actual: 'Slot appeared available for the second session' };
    if (i === 14) return { status: 'FAIL', actual: 'FHIR resource missing birthDate for prefer_not_to_say gender' };
    if (i === 23) return { status: 'BLOCKED', actual: 'Video consultation module not yet deployed' };
    if (i > 25) return { status: 'NOT_RUN', actual: '' };
    return { status: 'PASS', actual: 'As expected' };
  });

  await db.from('test_executions').insert(
    insertedCases!.map((c, i) => ({
      run_id: run.id, case_id: c.id, status: statuses[i].status,
      actual_result: statuses[i].actual, executed_by: adminId,
      executed_at: i <= 25 ? new Date().toISOString() : null,
    })),
  );

  // Two defects from the failed executions
  await db.from('defects').insert([
    {
      execution_id: (await db.from('test_executions').select('id').eq('run_id', run.id).eq('case_id', insertedCases![5].id).single()).data!.id,
      case_id: insertedCases![5].id,
      title: 'Double-booking check race: slot listed as available after concurrent booking',
      description: 'When two patients open booking simultaneously, both see the same slot and the second insert fails with a raw 500 instead of the friendly error.',
      severity: 'major', priority: 'high', status: 'NEW',
      steps_to_reproduce: '1. Open booking in two browsers\n2. Select the same slot\n3. Submit both',
      created_by: adminId,
    },
    {
      execution_id: (await db.from('test_executions').select('id').eq('run_id', run.id).eq('case_id', insertedCases![14].id).single()).data!.id,
      case_id: insertedCases![14].id,
      title: 'FHIR Patient omits birthDate when gender is prefer_not_to_say',
      description: 'Mapper returns gender "unknown" correctly but drops birthDate for patients with prefer_not_to_say gender.',
      severity: 'minor', priority: 'medium', status: 'ASSIGNED',
      steps_to_reproduce: 'GET /api/fhir/Patient/:id for a prefer_not_to_say patient',
      created_by: adminId,
    },
  ]);

  console.log('\nSeed complete.');
  console.log('──────────────────────────────────────────────');
  console.log('Login accounts (password for all: %s)', PASSWORD);
  console.log('Admin:    admin@mediconnect.test');
  console.log('Doctor:   mehta@mediconnect.test (approved)');
  console.log('           khan@mediconnect.test (pending approval)');
  console.log('Patient:  priya.sharma@mediconnect.test');
  console.log('──────────────────────────────────────────────');
  process.exit(0);
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
