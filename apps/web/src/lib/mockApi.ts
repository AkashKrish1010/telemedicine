import { useAuthStore } from '@/store/auth';

const now = Date.now();
const isoAgo = (days: number) => new Date(now - 86400000 * days).toISOString();
const isoAhead = (hours: number) => new Date(now + 3600000 * hours).toISOString();

function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

// Pre-seeded realistic clinical state for disconnected/mock mode
const db = {
  users: [
    { id: 'a0000000-0000-0000-0000-000000000001', email: 'admin@mediconnect.test', role: 'admin', display_name: 'System Administrator', created_at: isoAgo(30) },
    { id: 'dd000000-0000-0000-0000-000000000001', email: 'mehta@mediconnect.test', role: 'doctor', display_name: 'Anjali Mehta', created_at: isoAgo(28) },
    { id: 'dd000000-0000-0000-0000-000000000002', email: 'rao@mediconnect.test', role: 'doctor', display_name: 'Vikram Rao', created_at: isoAgo(25) },
    { id: 'dd000000-0000-0000-0000-000000000003', email: 'iyer@mediconnect.test', role: 'doctor', display_name: 'Lakshmi Iyer', created_at: isoAgo(20) },
    { id: 'dd000000-0000-0000-0000-000000000004', email: 'khan@mediconnect.test', role: 'doctor', display_name: 'Imran Khan', created_at: isoAgo(2) },
    { id: 'pp000000-0000-0000-0000-000000000001', email: 'priya.sharma@mediconnect.test', role: 'patient', display_name: 'Priya Sharma', created_at: isoAgo(18) },
    { id: 'pp000000-0000-0000-0000-000000000002', email: 'arjun.patel@mediconnect.test', role: 'patient', display_name: 'Arjun Patel', created_at: isoAgo(14) },
  ],
  doctors: [
    {
      id: 'dd000000-0000-0000-0000-000000000001',
      specialization: 'Cardiology',
      license_number: 'MCI-CARD-44101',
      years_experience: 12,
      consult_fee: 800,
      bio: 'Interventional cardiologist focused on preventive heart care and lipid optimization.',
      approval_status: 'APPROVED',
      profiles: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta', email: 'mehta@mediconnect.test', phone: '+91 9000000010' },
    },
    {
      id: 'dd000000-0000-0000-0000-000000000002',
      specialization: 'General Medicine',
      license_number: 'MCI-GEN-55023',
      years_experience: 8,
      consult_fee: 500,
      bio: 'Family medicine specialist with a focus on diabetes, hypertension, and longitudinal primary care.',
      approval_status: 'APPROVED',
      profiles: { id: 'dd000000-0000-0000-0000-000000000002', display_name: 'Vikram Rao', email: 'rao@mediconnect.test', phone: '+91 9000000011' },
    },
    {
      id: 'dd000000-0000-0000-0000-000000000003',
      specialization: 'Dermatology',
      license_number: 'MCI-DERM-33087',
      years_experience: 6,
      consult_fee: 600,
      bio: 'Clinical and cosmetic dermatology, teledermatology triage, and chronic skin conditions.',
      approval_status: 'APPROVED',
      profiles: { id: 'dd000000-0000-0000-0000-000000000003', display_name: 'Lakshmi Iyer', email: 'iyer@mediconnect.test', phone: '+91 9000000012' },
    },
    {
      id: 'dd000000-0000-0000-0000-000000000004',
      specialization: 'Pediatrics',
      license_number: 'MCI-PED-77012',
      years_experience: 4,
      consult_fee: 450,
      bio: 'Pediatric wellness and developmental care specialist awaiting credential verification.',
      approval_status: 'PENDING',
      profiles: { id: 'dd000000-0000-0000-0000-000000000004', display_name: 'Imran Khan', email: 'khan@mediconnect.test', phone: '+91 9000000013' },
    },
  ],
  appointments: [
    {
      id: 'aa000000-0000-0000-0000-000000000002',
      patient_id: 'pp000000-0000-0000-0000-000000000001',
      doctor_id: 'dd000000-0000-0000-0000-000000000001',
      slot_start: isoAhead(2),
      duration_minutes: 30,
      status: 'CONFIRMED',
      reason: 'Medication & resting pulse review',
      meeting_id: 'room-8421-ab9c',
      doctor: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta' },
      patient: { id: 'pp000000-0000-0000-0000-000000000001', display_name: 'Priya Sharma' },
    },
    {
      id: 'aa000000-0000-0000-0000-000000000001',
      patient_id: 'pp000000-0000-0000-0000-000000000001',
      doctor_id: 'dd000000-0000-0000-0000-000000000001',
      slot_start: isoAgo(3),
      duration_minutes: 30,
      status: 'COMPLETED',
      reason: 'Annual heart check-up',
      meeting_id: 'room-1102-cd4f',
      doctor: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta' },
      patient: { id: 'pp000000-0000-0000-0000-000000000001', display_name: 'Priya Sharma' },
    },
    {
      id: 'aa000000-0000-0000-0000-000000000003',
      patient_id: 'pp000000-0000-0000-0000-000000000002',
      doctor_id: 'dd000000-0000-0000-0000-000000000001',
      slot_start: isoAhead(24),
      duration_minutes: 30,
      status: 'PENDING',
      reason: 'Blood pressure follow-up',
      meeting_id: 'room-5591-ef1a',
      doctor: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta' },
      patient: { id: 'pp000000-0000-0000-0000-000000000002', display_name: 'Arjun Patel' },
    },
  ],
  consents: [
    {
      id: 'cc-1',
      patient_id: 'pp000000-0000-0000-0000-000000000001',
      doctor_id: 'dd000000-0000-0000-0000-000000000001',
      scope: 'ehr_full',
      granted_at: isoAgo(14),
      revoked_at: null as string | null,
      doctor: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta' },
      patient: { id: 'pp000000-0000-0000-0000-000000000001', display_name: 'Priya Sharma', email: 'priya.sharma@mediconnect.test' },
    },
    {
      id: 'cc-2',
      patient_id: 'pp000000-0000-0000-0000-000000000002',
      doctor_id: 'dd000000-0000-0000-0000-000000000001',
      scope: 'ehr_full',
      granted_at: isoAgo(10),
      revoked_at: null as string | null,
      doctor: { id: 'dd000000-0000-0000-0000-000000000001', display_name: 'Anjali Mehta' },
      patient: { id: 'pp000000-0000-0000-0000-000000000002', display_name: 'Arjun Patel', email: 'arjun.patel@mediconnect.test' },
    },
  ],
  ehr: {
    patient: { id: 'pp000000-0000-0000-0000-000000000001', date_of_birth: '1992-04-15', gender: 'female', blood_type: 'B+' },
    vitals: [
      { id: 'v-1', bp_systolic: 128, bp_diastolic: 84, pulse: 76, spo2: 98, temp_c: 36.8, weight_kg: 62, height_cm: 165, recorded_at: isoAgo(3) },
      { id: 'v-2', bp_systolic: 124, bp_diastolic: 80, pulse: 74, spo2: 99, temp_c: 36.7, weight_kg: 62, height_cm: 165, recorded_at: isoAgo(10) },
    ],
    conditions: [
      { id: 'cond-1', code: 'R00.0', description: 'Sinus tachycardia, mild', clinical_status: 'active', onset_date: '2024-06-12' },
    ],
    allergies: [
      { id: 'alg-1', substance: 'Penicillin', reaction: 'Skin rash', severity: 'moderate' },
    ],
    labResults: [
      { id: 'lab-1', test_name: 'TSH (Thyroid Stimulating Hormone)', result_value: '2.1', unit: 'mIU/L', reference_range: '0.4-4.0', collected_at: isoAgo(4) },
    ],
    medications: [
      { id: 'med-1', drug_name: 'Metoprolol 25mg', dosage: '1 tablet', frequency: 'twice daily', start_date: '2024-06-15' },
    ],
    clinicalNotes: [
      { id: 'note-1', created_at: isoAgo(3), payload: { note: 'Resting ECG shows normal sinus rhythm at 76 bpm. Continue Metoprolol 25mg BID and monitor morning BP.' } },
    ],
  },
  prescriptions: [
    {
      id: 'rx-10000001',
      appointment_id: 'aa000000-0000-0000-0000-000000000001',
      diagnosis: 'Stable sinus tachycardia',
      drugs: [{ drugName: 'Metoprolol 25mg', dosage: '1 tablet', frequency: 'twice daily', durationDays: 30, instructions: 'after meals' }],
      notes: 'Review after 30 days.',
      issued_at: isoAgo(3),
      doctor: { display_name: 'Anjali Mehta' },
    },
  ],
  invoices: [
    {
      id: 'inv-10000001',
      amount: 800,
      status: 'PAID',
      paid_at: isoAgo(2),
      created_at: isoAgo(3),
      appointment: { slot_start: isoAgo(3), reason: 'Annual heart check-up' },
    },
    {
      id: 'inv-10000002',
      amount: 500,
      status: 'UNPAID',
      paid_at: null as string | null,
      created_at: isoAgo(7),
      appointment: { slot_start: isoAgo(7), reason: 'Seasonal fatigue & lab panel' },
    },
  ],
  auditLogs: [
    { id: 1, user_id: 'a0000000-0000-0000-0000-000000000001', role: 'admin', action: 'LOGIN', resource_type: 'user', resource_id: 'a0000000', metadata: {}, occurred_at: isoAgo(0), profiles: { display_name: 'System Administrator' } },
    { id: 2, user_id: 'dd000000-0000-0000-0000-000000000001', role: 'doctor', action: 'EHR_READ', resource_type: 'patient_ehr', resource_id: 'pp000000', metadata: { allowed: true }, occurred_at: isoAgo(1), profiles: { display_name: 'Anjali Mehta' } },
    { id: 3, user_id: 'pp000000-0000-0000-0000-000000000001', role: 'patient', action: 'CONSENT_GRANTED', resource_type: 'consent', resource_id: 'cc-1', metadata: { scope: 'ehr_full' }, occurred_at: isoAgo(2), profiles: { display_name: 'Priya Sharma' } },
  ],
  suites: [
    { id: 'suite-1', name: 'Release 1.0 Regression', description: 'Core flows across all modules', test_cases: [{ count: 4 }] },
  ],
  cases: [
    { id: 'tc-10000001', suite_id: 'suite-1', title: 'Patient books an available slot', module: 'appointments', priority: 'critical', type: 'functional', preconditions: 'Approved doctor exists', steps: ['Browse doctors', 'Select slot', 'Confirm booking'], expected_result: 'Appointment created with status PENDING', created_at: isoAgo(5), suites: { id: 'suite-1', name: 'Release 1.0 Regression' } },
    { id: 'tc-10000002', suite_id: 'suite-1', title: 'Revoking consent blocks doctor EHR access', module: 'consent', priority: 'critical', type: 'security', preconditions: 'Active consent exists', steps: ['Revoke consent', 'Fetch /api/ehr/:id as doctor'], expected_result: '403 access denied returned', created_at: isoAgo(5), suites: { id: 'suite-1', name: 'Release 1.0 Regression' } },
    { id: 'tc-10000003', suite_id: 'suite-1', title: 'Double-booking same slot blocked', module: 'appointments', priority: 'high', type: 'functional', preconditions: 'Slot already booked', steps: ['Two patients book same slot'], expected_result: 'Second booking rejected', created_at: isoAgo(4), suites: { id: 'suite-1', name: 'Release 1.0 Regression' } },
    { id: 'tc-10000004', suite_id: 'suite-1', title: 'FHIR bundle export enforces consent', module: 'fhir', priority: 'high', type: 'security', preconditions: 'No active consent', steps: ['GET /api/fhir/Bundle/:id'], expected_result: '403 Consent required', created_at: isoAgo(4), suites: { id: 'suite-1', name: 'Release 1.0 Regression' } },
  ],
  runs: [
    { id: 'run-1', suite_id: 'suite-1', status: 'COMPLETED', started_at: isoAgo(2), completed_at: isoAgo(2) as string | null, suites: { name: 'Release 1.0 Regression' }, executions: [{ status: 'PASS' }, { status: 'PASS' }, { status: 'FAIL' }, { status: 'PASS' }] },
  ],
  executions: [
    { id: 'ex-1', run_id: 'run-1', case_id: 'tc-10000001', status: 'PASS', actual_result: 'As expected', executed_at: isoAgo(2) },
    { id: 'ex-2', run_id: 'run-1', case_id: 'tc-10000002', status: 'PASS', actual_result: '403 verified', executed_at: isoAgo(2) },
    { id: 'ex-3', run_id: 'run-1', case_id: 'tc-10000003', status: 'FAIL', actual_result: 'Concurrent request edge case', executed_at: isoAgo(2) },
    { id: 'ex-4', run_id: 'run-1', case_id: 'tc-10000004', status: 'PASS', actual_result: 'Consent check enforced', executed_at: isoAgo(2) },
  ],
  defects: [
    {
      id: 'def-1',
      title: 'Double-booking check race condition',
      description: 'Concurrent bookings both succeed under simultaneous load.',
      severity: 'major',
      priority: 'high',
      status: 'NEW',
      steps_to_reproduce: '1. Open two sessions\n2. Book the exact same slot simultaneously',
      resolution_notes: '',
      created_at: isoAgo(2),
      updated_at: isoAgo(2),
      case_id: 'tc-10000003',
      cases: { title: 'Double-booking same slot blocked', module: 'appointments' },
    },
  ],
};

function currentUser() {
  return useAuthStore.getState().user;
}

export async function handleMockRequest<T = unknown>(
  pathWithQuery: string,
  method = 'GET',
  body?: any,
): Promise<T> {
  const [rawPath, queryStr] = pathWithQuery.split('?');
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const params = new URLSearchParams(queryStr ?? '');
  const user = currentUser();

  // Doctors
  if (path === '/doctors' && method === 'GET') {
    const spec = (params.get('specialty') ?? '').toLowerCase();
    const list = db.doctors.filter(
      (d) => d.approval_status === 'APPROVED' && (!spec || d.specialization.toLowerCase().includes(spec)),
    );
    return { doctors: list } as T;
  }
  if (/^\/doctors\/[^/]+\/booked-slots$/.test(path) && method === 'GET') {
    const docId = path.split('/')[2];
    const bookedSlots = db.appointments
      .filter((a) => a.doctor_id === docId && !['CANCELLED', 'REJECTED'].includes(a.status))
      .map((a) => a.slot_start);
    return { bookedSlots } as T;
  }

  // Appointments
  if (path === '/appointments' && method === 'GET') {
    return { appointments: db.appointments } as T;
  }
  if (path === '/appointments' && method === 'POST') {
    const doc = db.doctors.find((d) => d.id === body?.doctorId);
    const appt = {
      id: uid('aa'),
      patient_id: user?.id ?? 'pp000000-0000-0000-0000-000000000001',
      doctor_id: body?.doctorId,
      slot_start: body?.slotStart,
      duration_minutes: 30,
      status: 'PENDING',
      reason: body?.reason ?? 'Consultation',
      meeting_id: uid('room'),
      doctor: { id: doc?.id ?? body?.doctorId, display_name: doc?.profiles?.display_name ?? 'Doctor' },
      patient: { id: user?.id ?? 'patient', display_name: user?.fullName ?? 'Patient' },
    };
    db.appointments.unshift(appt);
    return { appointment: appt } as T;
  }
  if (/^\/appointments\/[^/]+$/.test(path) && method === 'PUT') {
    const id = path.split('/')[2];
    const appt = db.appointments.find((a) => a.id === id);
    if (appt && body?.status) {
      appt.status = body.status;
      if (body.status === 'COMPLETED') {
        const doc = db.doctors.find((d) => d.id === appt.doctor_id);
        db.invoices.unshift({
          id: uid('inv'),
          amount: doc?.consult_fee ?? 500,
          status: 'UNPAID',
          paid_at: null,
          created_at: new Date().toISOString(),
          appointment: { slot_start: appt.slot_start, reason: appt.reason },
        });
      }
    }
    return { message: `Appointment ${String(body?.status ?? '').toLowerCase()}` } as T;
  }

  // Consents
  if (path === '/consents' && method === 'GET') {
    return { consents: db.consents } as T;
  }
  if (path === '/consents' && method === 'POST') {
    const doc = db.doctors.find((d) => d.id === body?.doctorId);
    const existing = db.consents.find((c) => c.doctor_id === body?.doctorId);
    if (existing) {
      existing.revoked_at = null;
      existing.scope = body?.scope ?? 'ehr_full';
      existing.granted_at = new Date().toISOString();
    } else {
      db.consents.unshift({
        id: uid('cc'),
        patient_id: user?.id ?? 'pp000000-0000-0000-0000-000000000001',
        doctor_id: body?.doctorId,
        scope: body?.scope ?? 'ehr_full',
        granted_at: new Date().toISOString(),
        revoked_at: null,
        doctor: { id: body?.doctorId, display_name: doc?.profiles?.display_name ?? 'Doctor' },
        patient: { id: user?.id ?? 'patient', display_name: user?.fullName ?? 'Patient', email: user?.email ?? '' },
      });
    }
    return { message: 'Consent granted' } as T;
  }
  if (/^\/consents\/[^/]+$/.test(path) && method === 'DELETE') {
    const id = path.split('/')[2];
    const c = db.consents.find((x) => x.id === id);
    if (c) c.revoked_at = new Date().toISOString();
    return { message: 'Consent revoked' } as T;
  }

  // EHR & FHIR
  if (/^\/ehr\/[^/]+$/.test(path) && method === 'GET') {
    return {
      ...db.ehr,
      patient: { ...db.ehr.patient, id: path.split('/')[2] },
    } as T;
  }
  if (/^\/ehr\/[^/]+\/vitals$/.test(path) && method === 'POST') {
    db.ehr.vitals.unshift({
      id: uid('v'),
      bp_systolic: body?.bpSystolic,
      bp_diastolic: body?.bpDiastolic,
      pulse: body?.pulse,
      spo2: body?.spo2,
      temp_c: body?.tempC,
      weight_kg: body?.weightKg,
      height_cm: body?.heightCm,
      recorded_at: new Date().toISOString(),
    });
    return { message: 'Vitals recorded' } as T;
  }
  if (/^\/ehr\/[^/]+\/conditions$/.test(path) && method === 'POST') {
    db.ehr.conditions.unshift({
      id: uid('cond'),
      code: body?.code,
      description: body?.description,
      clinical_status: body?.clinicalStatus ?? 'active',
      onset_date: body?.onsetDate,
    });
    return { message: 'Condition recorded' } as T;
  }
  if (/^\/ehr\/[^/]+\/allergies$/.test(path) && method === 'POST') {
    db.ehr.allergies.unshift({
      id: uid('alg'),
      substance: body?.substance,
      reaction: body?.reaction,
      severity: body?.severity ?? 'moderate',
    });
    return { message: 'Allergy recorded' } as T;
  }
  if (/^\/ehr\/[^/]+\/labs$/.test(path) && method === 'POST') {
    db.ehr.labResults.unshift({
      id: uid('lab'),
      test_name: body?.testName,
      result_value: body?.resultValue,
      unit: body?.unit,
      reference_range: body?.referenceRange,
      collected_at: new Date().toISOString(),
    });
    return { message: 'Lab result recorded' } as T;
  }
  if (/^\/ehr\/[^/]+\/medications$/.test(path) && method === 'POST') {
    db.ehr.medications.unshift({
      id: uid('med'),
      drug_name: body?.drugName,
      dosage: body?.dosage,
      frequency: body?.frequency,
      start_date: body?.startDate,
    });
    return { message: 'Medication recorded' } as T;
  }
  if (/^\/ehr\/[^/]+\/notes$/.test(path) && method === 'POST') {
    db.ehr.clinicalNotes.unshift({
      id: uid('note'),
      created_at: new Date().toISOString(),
      payload: { note: body?.note ?? '' },
    });
    return { message: 'Note recorded' } as T;
  }
  if (/^\/fhir\/Bundle\/[^/]+$/.test(path) && method === 'GET') {
    const pid = path.split('/')[3];
    return {
      resourceType: 'Bundle',
      id: `bundle-${Date.now()}`,
      type: 'collection',
      timestamp: new Date().toISOString(),
      entry: [
        { resource: { resourceType: 'Patient', id: pid, gender: db.ehr.patient.gender, birthDate: db.ehr.patient.date_of_birth } },
        ...db.ehr.vitals.map((v) => ({ resource: { resourceType: 'Observation', id: v.id, status: 'final', code: { text: 'Vital signs panel' } } })),
        ...db.ehr.conditions.map((c) => ({ resource: { resourceType: 'Condition', id: c.id, code: { text: c.description } } })),
        ...db.prescriptions.map((rx) => ({ resource: { resourceType: 'MedicationRequest', id: rx.id, status: 'active' } })),
      ],
    } as T;
  }

  // Prescriptions
  if (path === '/prescriptions' && method === 'GET') {
    return { prescriptions: db.prescriptions } as T;
  }
  if (path === '/prescriptions' && method === 'POST') {
    const rx = {
      id: uid('rx'),
      appointment_id: body?.appointmentId,
      diagnosis: body?.diagnosis,
      drugs: body?.drugs ?? [],
      notes: body?.notes ?? '',
      issued_at: new Date().toISOString(),
      doctor: { display_name: user?.fullName ?? 'Anjali Mehta' },
    };
    db.prescriptions.unshift(rx);
    return { prescription: rx } as T;
  }

  // Payments
  if (path === '/payments/invoices' && method === 'GET') {
    return { invoices: db.invoices } as T;
  }
  if (path === '/payments/intent' && method === 'POST') {
    const intentId = `pi_sandbox_${Date.now()}`;
    return { mode: 'sandbox_test', clientSecret: `${intentId}_secret_test`, invoiceId: body?.invoiceId } as T;
  }
  if (path === '/payments/confirm' && method === 'POST') {
    const inv = db.invoices.find((i) => i.id === body?.invoiceId);
    if (inv) {
      inv.status = 'PAID';
      inv.paid_at = new Date().toISOString();
    }
    return { message: 'Payment successful', invoiceId: body?.invoiceId } as T;
  }

  // Admin
  if (path === '/admin/overview' && method === 'GET') {
    const byStatus: Record<string, number> = {};
    db.appointments.forEach((a) => {
      byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
    });
    return {
      counts: {
        patients: db.users.filter((u) => u.role === 'patient').length,
        doctors: db.doctors.filter((d) => d.approval_status === 'APPROVED').length,
        pendingDoctors: db.doctors.filter((d) => d.approval_status === 'PENDING').length,
        appointments: db.appointments.length,
      },
      appointmentsByStatus: byStatus,
      revenue: db.invoices.filter((i) => i.status === 'PAID').reduce((s, i) => s + i.amount, 0),
      openDefects: db.defects.filter((d) => !['CLOSED', 'REJECTED'].includes(d.status)).length,
    } as T;
  }
  if (path === '/admin/analytics' && method === 'GET') {
    return {
      weekly: [
        { week: new Date().toISOString().slice(0, 10), appointments: db.appointments.length, revenue: 800, logins: 12 },
      ],
    } as T;
  }
  if (path === '/admin/pending-doctors' && method === 'GET') {
    return { doctors: db.doctors.filter((d) => d.approval_status === 'PENDING') } as T;
  }
  if (/^\/admin\/doctors\/[^/]+\/approval$/.test(path) && method === 'PUT') {
    const id = path.split('/')[3];
    const doc = db.doctors.find((d) => d.id === id);
    if (doc) doc.approval_status = body?.approve ? 'APPROVED' : 'REJECTED';
    return { message: `Doctor ${body?.approve ? 'approved' : 'rejected'}` } as T;
  }
  if (path === '/admin/users' && method === 'GET') {
    const role = params.get('role');
    return { users: role ? db.users.filter((u) => u.role === role) : db.users } as T;
  }
  if (path === '/admin/audit-logs' && method === 'GET') {
    const action = params.get('action');
    const role = params.get('role');
    const logs = db.auditLogs.filter(
      (l) => (!action || l.action === action) && (!role || l.role === role),
    );
    return { logs } as T;
  }

  // Testing studio
  if (path === '/testing/overview' && method === 'GET') {
    const passed = db.executions.filter((e) => e.status === 'PASS').length;
    const failed = db.executions.filter((e) => e.status === 'FAIL').length;
    const blocked = db.executions.filter((e) => e.status === 'BLOCKED').length;
    const byModule: Record<string, { total: number; passed: number; failed: number }> = {};
    db.executions.forEach((e) => {
      const mod = db.cases.find((c) => c.id === e.case_id)?.module ?? 'general';
      byModule[mod] ??= { total: 0, passed: 0, failed: 0 };
      byModule[mod].total += 1;
      if (e.status === 'PASS') byModule[mod].passed += 1;
      if (e.status === 'FAIL') byModule[mod].failed += 1;
    });
    return {
      totals: {
        cases: db.cases.length,
        suites: db.suites.length,
        runs: db.runs.length,
        executions: db.executions.length,
        passed,
        failed,
        blocked,
        defects: db.defects.length,
        openDefects: db.defects.filter((d) => !['CLOSED', 'REJECTED'].includes(d.status)).length,
        passRate: db.executions.length ? +((passed / db.executions.length) * 100).toFixed(1) : 0,
      },
      byModule,
      defectDensity: db.cases.length ? +(db.defects.length / db.cases.length).toFixed(2) : 0,
    } as T;
  }
  if (path === '/testing/suites' && method === 'GET') {
    return { suites: db.suites } as T;
  }
  if (path === '/testing/suites' && method === 'POST') {
    const suite = { id: uid('suite'), name: body?.name, description: body?.description ?? '', test_cases: [{ count: 0 }] };
    db.suites.unshift(suite);
    return { suite } as T;
  }
  if (path === '/testing/cases' && method === 'GET') {
    const mod = params.get('module');
    const prio = params.get('priority');
    return {
      cases: db.cases.filter((c) => (!mod || c.module === mod) && (!prio || c.priority === prio)),
    } as T;
  }
  if (path === '/testing/cases' && method === 'POST') {
    const suite = db.suites.find((s) => s.id === body?.suiteId);
    const tc = {
      id: uid('tc'),
      suite_id: body?.suiteId ?? null,
      title: body?.title,
      module: body?.module,
      priority: body?.priority,
      type: body?.type,
      preconditions: body?.preconditions ?? '',
      steps: body?.steps ?? [],
      expected_result: body?.expectedResult ?? '',
      created_at: new Date().toISOString(),
      suites: suite ? { id: suite.id, name: suite.name } : { id: '', name: '' },
    };
    db.cases.unshift(tc);
    return { testCase: tc } as T;
  }
  if (/^\/testing\/cases\/[^/]+$/.test(path) && method === 'PUT') {
    const id = path.split('/')[3];
    const tc = db.cases.find((c) => c.id === id);
    if (tc) {
      tc.title = body?.title ?? tc.title;
      tc.module = body?.module ?? tc.module;
      tc.priority = body?.priority ?? tc.priority;
      tc.type = body?.type ?? tc.type;
      tc.preconditions = body?.preconditions ?? tc.preconditions;
      tc.steps = body?.steps ?? tc.steps;
      tc.expected_result = body?.expectedResult ?? tc.expected_result;
      tc.suite_id = body?.suiteId ?? tc.suite_id;
    }
    return { testCase: tc } as T;
  }
  if (/^\/testing\/cases\/[^/]+$/.test(path) && method === 'DELETE') {
    const id = path.split('/')[3];
    db.cases = db.cases.filter((c) => c.id !== id);
    return { message: 'Test case deleted' } as T;
  }
  if (path === '/testing/runs' && method === 'GET') {
    return { runs: db.runs } as T;
  }
  if (path === '/testing/runs' && method === 'POST') {
    const suite = db.suites.find((s) => s.id === body?.suiteId);
    const runId = uid('run');
    const suiteCases = db.cases.filter((c) => !body?.suiteId || c.suite_id === body.suiteId);
    const newExecs = suiteCases.map((c) => ({
      id: uid('ex'),
      run_id: runId,
      case_id: c.id,
      status: 'NOT_RUN',
      actual_result: '',
      executed_at: null as unknown as string,
    }));
    db.executions.push(...newExecs);
    const run = {
      id: runId,
      suite_id: body?.suiteId,
      status: 'RUNNING',
      started_at: new Date().toISOString(),
      completed_at: null,
      suites: { name: suite?.name ?? 'Suite' },
      executions: newExecs.map((e) => ({ status: e.status })),
    };
    db.runs.unshift(run);
    return { run } as T;
  }
  if (/^\/testing\/runs\/[^/]+\/executions$/.test(path) && method === 'GET') {
    const runId = path.split('/')[3];
    const execs = db.executions
      .filter((e) => e.run_id === runId)
      .map((e) => ({ ...e, test_cases: db.cases.find((c) => c.id === e.case_id) ?? null }));
    return { executions: execs } as T;
  }
  if (/^\/testing\/executions\/[^/]+$/.test(path) && method === 'PUT') {
    const id = path.split('/')[3];
    const ex = db.executions.find((e) => e.id === id);
    if (ex) {
      ex.status = body?.status ?? ex.status;
      ex.actual_result = body?.actualResult ?? ex.actual_result;
      ex.executed_at = new Date().toISOString();
      const run = db.runs.find((r) => r.id === ex.run_id);
      if (run) {
        run.executions = db.executions.filter((e) => e.run_id === run.id).map((e) => ({ status: e.status }));
      }
    }
    return { message: 'Execution recorded' } as T;
  }
  if (/^\/testing\/runs\/[^/]+\/complete$/.test(path) && method === 'PUT') {
    const id = path.split('/')[3];
    const run = db.runs.find((r) => r.id === id);
    if (run) {
      run.status = 'COMPLETED';
      run.completed_at = new Date().toISOString();
    }
    return { message: 'Run completed' } as T;
  }
  if (path === '/testing/defects' && method === 'GET') {
    const st = params.get('status');
    return { defects: st ? db.defects.filter((d) => d.status === st) : db.defects } as T;
  }
  if (path === '/testing/defects' && method === 'POST') {
    const linked = db.cases.find((c) => c.id === body?.caseId);
    const d = {
      id: uid('def'),
      title: body?.title,
      description: body?.description,
      severity: body?.severity ?? 'minor',
      priority: body?.priority ?? 'medium',
      status: 'NEW',
      steps_to_reproduce: body?.stepsToReproduce ?? '',
      resolution_notes: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      case_id: body?.caseId ?? '',
      cases: linked ? { title: linked.title, module: linked.module } : { title: '', module: '' },
    };
    db.defects.unshift(d);
    return { defect: d } as T;
  }
  if (/^\/testing\/defects\/[^/]+$/.test(path) && method === 'PUT') {
    const id = path.split('/')[3];
    const d = db.defects.find((x) => x.id === id);
    if (d) {
      d.status = body?.status ?? d.status;
      d.resolution_notes = body?.resolutionNotes ?? d.resolution_notes;
      d.updated_at = new Date().toISOString();
    }
    return { message: 'Defect updated' } as T;
  }

  return {} as T;
}
