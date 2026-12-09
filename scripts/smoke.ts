/**
 * End-to-end smoke test against the running local stack (API :3001).
 */
const BASE = 'http://127.0.0.1:3001';

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${path}`, init);
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text: text.slice(0, 200) };
}

async function login(email: string, password: string) {
  return call('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

async function main() {
  const results: Array<{ test: string; pass: boolean; info: string }> = {};
  const check = (name: string, pass: boolean, info = '') => {
    results[name] = { pass, info };
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
  };

  // 1. Health
  const health = await call('/api/health');
  check('API health', health.status === 200 && health.json?.database === 'connected');

  // 2. Public doctors list
  const doctors = await call('/api/doctors');
  check('Public doctor directory', doctors.status === 200 && Array.isArray(doctors.json?.doctors) && doctors.json.doctors.length >= 3, `${doctors.json?.doctors?.length} approved doctors`);

  // 3. Admin login
  const admin = await login('admin@mediconnect.test', 'Test1234');
  check('Admin login', admin.status === 200 && admin.json?.user?.role === 'admin');

  // 4. Patient login
  const patient = await login('priya.sharma@mediconnect.test', 'Test1234');
  check('Patient login', patient.status === 200 && patient.json?.user?.role === 'patient');

  // 5. Doctor login
  const doctor = await login('mehta@mediconnect.test', 'Test1234');
  check('Doctor login (approved)', doctor.status === 200 && doctor.json?.user?.role === 'doctor');

  // 6. Pending doctor rejected
  const pending = await login('khan@mediconnect.test', 'Test1234');
  check('Pending doctor blocked', pending.status === 403, pending.json?.error?.slice(0, 60) ?? '');

  // 7. Bad password rejected
  const bad = await login('priya.sharma@mediconnect.test', 'WrongPass1');
  check('Wrong password rejected', bad.status === 401);

  const adminAuth = { Authorization: `Bearer ${admin.json.accessToken}`, 'content-type': 'application/json' };
  const patAuth = { Authorization: `Bearer ${patient.json.accessToken}`, 'content-type': 'application/json' };
  const docAuth = { Authorization: `Bearer ${doctor.json.accessToken}`, 'content-type': 'application/json' };

  // 8. Patient can read own EHR
  const ehr = await call(`/api/ehr/${patient.json.user.id}`, { headers: patAuth });
  check('Patient reads own EHR', ehr.status === 200 && Array.isArray(ehr.json?.vitals), `${ehr.json?.vitals?.length ?? 0} vitals`);

  // 9. Doctor reads consented patient EHR
  const consents = await call('/api/consents', { headers: docAuth });
  const firstConcent = consents.json?.consents?.[0];
  const docEhr = await call(`/api/ehr/${firstConcent?.patient_id}`, { headers: docAuth });
  check('Doctor reads consented EHR', docEhr.status === 200 && !!docEhr.json?.patient, firstConcent?.patient?.display_name ?? '');

  // 10. Doctor without consent denied (patient deepak not consented to Dr. Mehta)
  const noConsentPatients = consents.json?.consents?.map((c: any) => c.patient_id) ?? [];
  const otherPatient = await login('fatima.sheikh@mediconnect.test', 'Test1234');
  const denied = await call(`/api/ehr/${otherPatient.json.user.id}`, { headers: docAuth });
  const deniedPass = otherPatient.status === 200 && (denied.status === 403 || noConsentPatients.includes(otherPatient.json.user.id) === false);
  check('Doctor denied without consent', denied.status === 403, denied.json?.error?.slice(0, 50) ?? '');

  // 11. RBAC: patient blocked from admin route
  const rbac = await call('/api/admin/overview', { headers: patAuth });
  check('RBAC: patient blocked from admin', rbac.status === 403);

  // 12. RBAC: anonymous blocked
  const anon = await call('/api/admin/overview');
  check('RBAC: anonymous blocked', anon.status === 401);

  // 13. Admin overview (live metrics)
  const overview = await call('/api/admin/overview', { headers: adminAuth });
  check('Admin overview', overview.status === 200 && overview.json?.counts?.patients >= 6, `patients: ${overview.json?.counts?.patients}`);

  // 14. Patient appointments list
  const appts = await call('/api/appointments', { headers: patAuth });
  check('Patient appointments', appts.status === 200 && Array.isArray(appts.json?.appointments));

  // 15. Patient books an appointment
  const doctorId = doctors.json.doctors[0].id;
  const slot = new Date(Date.now() + 86400000).toISOString();
  const booked = await call('/api/appointments', {
    method: 'POST', headers: patAuth,
    body: JSON.stringify({ doctorId, slotStart: slot, reason: 'Smoke test booking' }),
  });
  check('Patient books appointment', booked.status === 201, booked.json?.appointment?.id?.slice(0, 8) ?? booked.text);

  // 16. Double-booking blocked
  const clash = await call('/api/appointments', {
    method: 'POST', headers: patAuth,
    body: JSON.stringify({ doctorId, slotStart: slot, reason: 'Clash attempt' }),
  });
  check('Double-booking blocked', clash.status === 400, clash.json?.error?.slice(0, 50) ?? '');

  // 17. Patient cancels
  const apptId = booked.json?.appointment?.id;
  const cancelled = await call(`/api/appointments/${apptId}`, {
    method: 'PUT', headers: patAuth, body: JSON.stringify({ status: 'CANCELLED' }),
  });
  check('Patient cancels appointment', cancelled.status === 200, cancelled.json?.message ?? '');

  // 18. Slot freed by cancellation — rebookable
  const rebook = await call('/api/appointments', {
    method: 'POST', headers: patAuth,
    body: JSON.stringify({ doctorId, slotStart: slot, reason: 'Rebook after cancel' }),
  });
  check('Cancelled slot rebookable', rebook.status === 201);
  if (rebook.status === 201) {
    await call(`/api/appointments/${rebook.json.appointment.id}`, { method: 'PUT', headers: patAuth, body: JSON.stringify({ status: 'CANCELLED' }) });
  }

  // 19. FHIR resource
  const fhir = await call(`/api/fhir/Patient/${patient.json.user.id}`, { headers: patAuth });
  check('FHIR Patient resource', fhir.status === 200 && fhir.json?.resourceType === 'Patient', `gender: ${fhir.json?.gender ?? '?'}`);

  // 20. FHIR bundle (own export)
  const bundle = await call(`/api/fhir/Bundle/${patient.json.user.id}`, { headers: patAuth });
  check('FHIR bundle export', bundle.status === 200 && bundle.json?.resourceType === 'Bundle', `${bundle.json?.entry?.length ?? 0} entries`);

  // 21. FHIR denied without consent
  const fhirDenied = await call(`/api/fhir/Bundle/${otherPatient.json.user.id}`, { headers: docAuth });
  check('FHIR export consent-gated', fhirDenied.status === 403);

  // 22. Testing dashboard overview
  const testing = await call('/api/testing/overview', { headers: adminAuth });
  check('Testing overview (live data)', testing.status === 200 && testing.json?.totals?.cases === 30,
    `cases: ${testing.json?.totals?.cases}, pass rate: ${testing.json?.totals?.passRate}%`);

  // 23. Test cases list
  const cases = await call('/api/testing/cases?module=auth', { headers: adminAuth });
  check('Test cases filtered', cases.status === 200 && (cases.json?.cases?.length ?? 0) >= 2, `${cases.json?.cases?.length} auth cases`);

  // 24. Defects list
  const defects = await call('/api/testing/defects', { headers: adminAuth });
  check('Defect tracker', defects.status === 200 && (defects.json?.defects?.length ?? 0) >= 2, `${defects.json?.defects?.length} defects`);

  // 25. Patient blocked from testing dashboard
  const patTesting = await call('/api/testing/overview', { headers: patAuth });
  check('RBAC: patient blocked from testing', patTesting.status === 403);

  // 26. Prescriptions list (patient)
  const rx = await call('/api/prescriptions', { headers: patAuth });
  check('Patient prescriptions', rx.status === 200 && (rx.json?.prescriptions?.length ?? 0) >= 1, `${rx.json?.prescriptions?.length} prescriptions`);

  // 27. Invoice paid status
  const invoices = await call('/api/payments/invoices', { headers: patAuth });
  const inv = invoices.json?.invoices?.[0];
  check('Invoice present + paid', invoices.status === 200 && inv?.status === 'PAID', `₹${inv?.amount} ${inv?.status}`);

  // 28. Sandbox payment on a new unpaid invoice — create via completed consult? Use existing UNPAID if any
  // (skipped if none seeded; booking flow generates them on COMPLETED)

  // 29. Audit logs
  const logs = await call('/api/admin/audit-logs?limit=50', { headers: adminAuth });
  check('Audit log written', logs.status === 200 && (logs.json?.logs?.length ?? 0) >= 5, `${logs.json?.logs?.length} entries`);

  // 30. Registration of new patient via API
  const newEmail = `smoke.${Date.now()}@mediconnect.test`;
  const reg = await call('/api/auth/register', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      role: 'patient', email: newEmail, password: 'Passw0rd1', fullName: 'Smoke Tester',
      phone: '+91 9812345678', dateOfBirth: '1995-05-05', gender: 'male', bloodType: 'O+',
    }),
  });
  check('New patient registration', reg.status === 201, newEmail);

  const failed: string[] = Object.entries(results).filter(([, v]) => !v.pass).map(([k]) => k);
  console.log(`\n${failed.length === 0 ? 'ALL CHECKS PASSED' : failed.length + ' FAILED: ' + failed.join(', ')}`);
}

main().catch((e) => { console.error('smoke crashed:', e); process.exit(1); });
