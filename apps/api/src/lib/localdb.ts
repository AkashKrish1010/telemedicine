/**
 * Self-contained in-memory database used when SUPABASE_URL is not set or is a placeholder.
 * Pre-seeded with all synthetic demo data. Persists for the lifetime of a Vercel function instance.
 * Provides a Supabase-like chainable query interface (including relational joins) so all route handlers work unchanged.
 */
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const LOCAL_JWT_SECRET = process.env.LOCAL_JWT_SECRET ?? 'mediconnect-local-jwt-secret-2024';

// ── Types ──────────────────────────────────────────────────────────────────
type Row = Record<string, unknown>;
type Table = Map<string, Row>;

// ── Storage ────────────────────────────────────────────────────────────────
const store: Record<string, Table> = {};

function getTable(name: string): Table {
  if (!store[name]) store[name] = new Map();
  return store[name];
}

function allRows(name: string): Row[] {
  return Array.from(getTable(name).values());
}

function getById(name: string, id: unknown): Row | null {
  if (typeof id !== 'string') return null;
  return getTable(name).get(id) ?? null;
}

function insertRow(name: string, row: Row): Row {
  const id = (row.id as string) ?? randomUUID();
  const r = { ...row, id, created_at: row.created_at ?? new Date().toISOString() };
  getTable(name).set(id, r);
  return r;
}

function upsertRow(name: string, row: Row, conflictKey: string): Row {
  const existing = allRows(name).find(r => r[conflictKey] === row[conflictKey]);
  if (existing) {
    const updated = { ...existing, ...row, id: existing.id };
    getTable(name).set(existing.id as string, updated);
    return updated;
  }
  return insertRow(name, row);
}

/** Hydrate Supabase-style embedded relations for local mode. */
function hydrateRow(table: string, row: Row, selectRaw: string): Row | null {
  if (!selectRaw || selectRaw === '*') return { ...row };
  const out: Row = { ...row };

  if (table === 'doctors' && selectRaw.includes('profiles')) {
    const profile = getById('profiles', row.id);
    if (selectRaw.includes('profiles!inner') && !profile) return null;
    out.profiles = profile
      ? { id: profile.id, display_name: profile.display_name, email: profile.email, phone: profile.phone }
      : null;
  }

  if (table === 'patients' && selectRaw.includes('profiles')) {
    const profile = getById('profiles', row.id);
    out.profiles = profile
      ? { id: profile.id, display_name: profile.display_name, email: profile.email, phone: profile.phone }
      : null;
  }

  if (table === 'appointments') {
    if (selectRaw.includes('patient:')) {
      const p = getById('profiles', row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name, email: p.email } : null;
    }
    if (selectRaw.includes('doctor:')) {
      const d = getById('profiles', row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name, email: d.email } : null;
    }
  }

  if (table === 'consents') {
    if (selectRaw.includes('doctor:')) {
      const d = getById('profiles', row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name, email: d.email } : null;
    }
    if (selectRaw.includes('patient:')) {
      const p = getById('profiles', row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name, email: p.email } : null;
    }
  }

  if (table === 'prescriptions') {
    if (selectRaw.includes('doctor:')) {
      const d = getById('profiles', row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name } : null;
    }
    if (selectRaw.includes('patient:')) {
      const p = getById('profiles', row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name } : null;
    }
  }

  if (table === 'invoices' && selectRaw.includes('appointment:')) {
    const appt = getById('appointments', row.appointment_id);
    out.appointment = appt
      ? { id: appt.id, slot_start: appt.slot_start, reason: appt.reason, doctor_id: appt.doctor_id }
      : null;
  }

  if (table === 'audit_logs' && selectRaw.includes('profiles')) {
    const p = getById('profiles', row.user_id);
    out.profiles = p ? { display_name: p.display_name } : null;
  }

  if (table === 'test_cases' && selectRaw.includes('suites:')) {
    const s = getById('test_suites', row.suite_id);
    out.suites = s ? { id: s.id, name: s.name } : null;
  }

  if (table === 'test_suites' && selectRaw.includes('test_cases(count)')) {
    const count = allRows('test_cases').filter(c => c.suite_id === row.id).length;
    out.test_cases = [{ count }];
  }

  if (table === 'test_runs') {
    if (selectRaw.includes('suites:')) {
      const s = getById('test_suites', row.suite_id);
      out.suites = s ? { name: s.name } : null;
    }
    if (selectRaw.includes('executions:')) {
      out.executions = allRows('test_executions')
        .filter(e => e.run_id === row.id)
        .map(e => ({ status: e.status }));
    }
  }

  if (table === 'test_executions' && selectRaw.includes('test_cases')) {
    const tc = getById('test_cases', row.case_id);
    out.test_cases = tc
      ? {
          id: tc.id,
          title: tc.title,
          module: tc.module,
          priority: tc.priority,
          type: tc.type,
          steps: tc.steps,
          expected_result: tc.expected_result,
        }
      : null;
  }

  if (table === 'defects') {
    if (selectRaw.includes('cases:')) {
      const tc = getById('test_cases', row.case_id);
      out.cases = tc ? { title: tc.title, module: tc.module } : null;
    }
    if (selectRaw.includes('assignee:')) {
      const p = getById('profiles', row.assigned_to);
      out.assignee = p ? { id: p.id, display_name: p.display_name } : null;
    }
  }

  return out;
}

// ── Query builder ──────────────────────────────────────────────────────────
class Query {
  private _table: string;
  private _filters: Array<(r: Row) => boolean> = [];
  private _selectRaw = '*';
  private _orderBy: { col: string; asc: boolean } | null = null;
  private _lim: number | null = null;
  private _single = false;
  private _maybeSingle = false;
  private _insertData: Row | Row[] | null = null;
  private _updateData: Row | null = null;
  private _deleteFlag = false;
  private _upsertConflict: string | null = null;
  private _countOnly = false;

  constructor(table: string) { this._table = table; }

  select(cols = '*', opts?: { count?: string; head?: boolean }) {
    this._selectRaw = cols;
    if (opts?.head) this._countOnly = true;
    return this;
  }
  eq(col: string, val: unknown) { this._filters.push(r => r[col] === val); return this; }
  neq(col: string, val: unknown) { this._filters.push(r => r[col] !== val); return this; }
  gt(col: string, val: unknown) { this._filters.push(r => (r[col] as number) > (val as number)); return this; }
  gte(col: string, val: unknown) { this._filters.push(r => (r[col] as number) >= (val as number)); return this; }
  lt(col: string, val: unknown) { this._filters.push(r => (r[col] as number) < (val as number)); return this; }
  lte(col: string, val: unknown) { this._filters.push(r => (r[col] as number) <= (val as number)); return this; }
  like(col: string, pat: string) {
    const re = new RegExp(pat.replace(/%/g, '.*'), 'i');
    this._filters.push(r => re.test(String(r[col] ?? '')));
    return this;
  }
  ilike(col: string, pat: string) { return this.like(col, pat); }
  is(col: string, val: unknown) {
    if (val === null) this._filters.push(r => r[col] == null);
    else this._filters.push(r => r[col] === val);
    return this;
  }
  not(col: string, op: string, val: unknown) {
    if (op === 'in') {
      const arr = String(val).replace(/[()""]/g, '').split(',').map(s => s.trim());
      this._filters.push(r => !arr.includes(String(r[col])));
    }
    return this;
  }
  in(col: string, vals: unknown[]) { this._filters.push(r => vals.includes(r[col])); return this; }
  order(col: string, opts?: { ascending?: boolean }) {
    this._orderBy = { col, asc: opts?.ascending !== false };
    return this;
  }
  limit(n: number) { this._lim = n; return this; }
  single() { this._single = true; return this; }
  maybeSingle() { this._maybeSingle = true; return this; }
  insert(data: Row | Row[]) { this._insertData = data; return this; }
  update(data: Row) { this._updateData = data; return this; }
  upsert(data: Row | Row[], opts?: { onConflict?: string }) {
    this._insertData = data;
    this._upsertConflict = opts?.onConflict ?? 'id';
    return this;
  }
  delete() { this._deleteFlag = true; return this; }

  async throwOnError() { return this; }

  // Execute (ensures seed is complete before touching store)
  then(resolve: (v: { data: unknown; error: null; count?: number }) => void, reject: (e: unknown) => void) {
    ensureSeeded()
      .then(() => resolve(this._exec()))
      .catch(reject);
  }
  async execute() {
    await ensureSeeded();
    return this._exec();
  }

  _exec(): { data: unknown; error: null; count?: number } {
    // INSERT
    if (this._insertData !== null && !this._upsertConflict) {
      const rows = Array.isArray(this._insertData) ? this._insertData : [this._insertData];
      const inserted = rows.map(r => insertRow(this._table, r));
      if (this._single || this._maybeSingle) return { data: inserted[0] ?? null, error: null };
      return { data: inserted, error: null };
    }
    // UPSERT
    if (this._insertData !== null && this._upsertConflict) {
      const rows = Array.isArray(this._insertData) ? this._insertData : [this._insertData];
      const upserted = rows.map(r => upsertRow(this._table, r, this._upsertConflict!));
      if (this._single || this._maybeSingle) return { data: upserted[0] ?? null, error: null };
      return { data: upserted, error: null };
    }
    // UPDATE
    if (this._updateData !== null) {
      const rows = allRows(this._table).filter(r => this._filters.every(f => f(r)));
      const updatedRows = rows.map(r => {
        const updated = { ...r, ...this._updateData, id: r.id, updated_at: new Date().toISOString() };
        getTable(this._table).set(r.id as string, updated);
        return updated;
      });
      if (this._single) return { data: updatedRows[0] ?? null, error: null };
      return { data: updatedRows, error: null };
    }
    // DELETE
    if (this._deleteFlag) {
      const rows = allRows(this._table).filter(r => this._filters.every(f => f(r)));
      rows.forEach(r => getTable(this._table).delete(r.id as string));
      return { data: rows, error: null };
    }
    // SELECT
    let rows = allRows(this._table)
      .filter(r => this._filters.every(f => f(r)))
      .map(r => hydrateRow(this._table, r, this._selectRaw))
      .filter((r): r is Row => r !== null);

    if (this._orderBy) {
      const { col, asc } = this._orderBy;
      rows.sort((a, b) => {
        const av = a[col] ?? ''; const bv = b[col] ?? '';
        return asc ? (av < bv ? -1 : av > bv ? 1 : 0) : (av > bv ? -1 : av < bv ? 1 : 0);
      });
    }
    if (this._lim) rows = rows.slice(0, this._lim);
    if (this._countOnly) return { data: null, error: null, count: rows.length };
    if (this._single) return { data: rows[0] ?? null, error: null };
    if (this._maybeSingle) return { data: rows[0] ?? null, error: null };
    return { data: rows, error: null, count: rows.length };
  }
}

// ── Local "Supabase" client ─────────────────────────────────────────────────
export const localDb = {
  from: (table: string) => new Query(table),
  auth: {
    admin: {
      createUser: async (opts: { email: string; password: string; email_confirm?: boolean; user_metadata?: Record<string, unknown> }) => {
        await ensureSeeded();
        const existing = allRows('auth_users').find(u => u.email === opts.email.toLowerCase());
        if (existing) return { data: null, error: { message: 'User already registered', status: 422 } };
        const hash = await bcrypt.hash(opts.password, 10);
        const id = randomUUID();
        const user = insertRow('auth_users', {
          id, email: opts.email.toLowerCase(),
          encrypted_password: hash,
          email_confirmed_at: new Date().toISOString(),
          raw_user_meta_data: opts.user_metadata ?? {},
        });
        return { data: { user }, error: null };
      },
      deleteUser: async (id: string) => {
        await ensureSeeded();
        getTable('auth_users').delete(id);
        return { data: {}, error: null };
      },
      listUsers: async () => {
        await ensureSeeded();
        return { data: { users: allRows('auth_users') }, error: null };
      },
      getUserById: async (id: string) => {
        await ensureSeeded();
        const user = getTable('auth_users').get(id);
        return { data: { user: user ?? null }, error: user ? null : { message: 'Not found' } };
      },
    },
    getUser: async (token: string) => {
      await ensureSeeded();
      try {
        const payload = jwt.verify(token, LOCAL_JWT_SECRET) as { sub: string };
        const user = getTable('auth_users').get(payload.sub);
        return { data: { user: user ?? null }, error: user ? null : { message: 'No user' } };
      } catch {
        return { data: { user: null }, error: { message: 'Invalid token' } };
      }
    },
    signInWithPassword: async (creds: { email: string; password: string }) => {
      await ensureSeeded();
      const user = allRows('auth_users').find(u => u.email === creds.email.toLowerCase());
      if (!user) return { data: null, error: { message: 'Invalid login credentials' } };
      const ok = await bcrypt.compare(creds.password, user.encrypted_password as string);
      if (!ok) return { data: null, error: { message: 'Invalid login credentials' } };
      const accessToken = jwt.sign({ sub: user.id, email: user.email, role: 'authenticated' }, LOCAL_JWT_SECRET, { expiresIn: 3600 });
      const refreshToken = jwt.sign({ sub: user.id, type: 'refresh' }, LOCAL_JWT_SECRET, { expiresIn: '7d' });
      return { data: { session: { access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 }, user }, error: null };
    },
    refreshSession: async (opts: { refresh_token: string }) => {
      await ensureSeeded();
      try {
        const p = jwt.verify(opts.refresh_token, LOCAL_JWT_SECRET) as { sub: string };
        const user = getTable('auth_users').get(p.sub);
        if (!user) return { data: null, error: { message: 'User not found' } };
        const accessToken = jwt.sign({ sub: user.id, email: user.email, role: 'authenticated' }, LOCAL_JWT_SECRET, { expiresIn: 3600 });
        const refreshToken = jwt.sign({ sub: user.id, type: 'refresh' }, LOCAL_JWT_SECRET, { expiresIn: '7d' });
        return { data: { session: { access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 } }, error: null };
      } catch {
        return { data: null, error: { message: 'Invalid refresh token' } };
      }
    },
  },
};

// ── Seed data ──────────────────────────────────────────────────────────────
let seedPromise: Promise<void> | null = null;
export function ensureSeeded(): Promise<void> {
  if (!seedPromise) seedPromise = _seedAll();
  return seedPromise;
}

async function _seedAll() {
  const PASSWORD = 'Test1234';
  const sharedHash = await bcrypt.hash(PASSWORD, 8);

  const mkUser = (id: string, email: string, name: string, role: string, phone: string) => {
    insertRow('auth_users', { id, email, encrypted_password: sharedHash, email_confirmed_at: new Date().toISOString(), raw_user_meta_data: { full_name: name, role } });
    insertRow('profiles', { id, email, role, display_name: name, phone });
  };

  // Admin
  const adminId = 'a0000000-0000-0000-0000-000000000001';
  mkUser(adminId, 'admin@mediconnect.test', 'System Administrator', 'admin', '+91 9000000001');

  // Doctors
  const d1 = 'dd000000-0000-0000-0000-000000000001';
  const d2 = 'dd000000-0000-0000-0000-000000000002';
  const d3 = 'dd000000-0000-0000-0000-000000000003';
  const d4 = 'dd000000-0000-0000-0000-000000000004';
  mkUser(d1, 'mehta@mediconnect.test', 'Anjali Mehta', 'doctor', '+91 9000000010');
  mkUser(d2, 'rao@mediconnect.test', 'Vikram Rao', 'doctor', '+91 9000000011');
  mkUser(d3, 'iyer@mediconnect.test', 'Lakshmi Iyer', 'doctor', '+91 9000000012');
  mkUser(d4, 'khan@mediconnect.test', 'Imran Khan', 'doctor', '+91 9000000013');

  insertRow('doctors', { id: d1, specialization: 'Cardiology', license_number: 'MCI-CARD-44101', years_experience: 12, consult_fee: 800, bio: 'Interventional cardiologist focused on preventive heart care and lipid optimization.', approval_status: 'APPROVED' });
  insertRow('doctors', { id: d2, specialization: 'General Medicine', license_number: 'MCI-GEN-55023', years_experience: 8, consult_fee: 500, bio: 'Family medicine specialist with a focus on diabetes, hypertension, and longitudinal primary care.', approval_status: 'APPROVED' });
  insertRow('doctors', { id: d3, specialization: 'Dermatology', license_number: 'MCI-DERM-33087', years_experience: 6, consult_fee: 600, bio: 'Clinical and cosmetic dermatology, teledermatology triage, and chronic skin conditions.', approval_status: 'APPROVED' });
  insertRow('doctors', { id: d4, specialization: 'Pediatrics', license_number: 'MCI-PED-77012', years_experience: 4, consult_fee: 450, bio: 'Pediatric wellness and developmental care specialist awaiting credential verification.', approval_status: 'PENDING' });

  // Patients
  const patients = [
    ['pp000000-0000-0000-0000-000000000001', 'priya.sharma@mediconnect.test', 'Priya Sharma', '1992-04-15', 'female', 'B+'],
    ['pp000000-0000-0000-0000-000000000002', 'arjun.patel@mediconnect.test', 'Arjun Patel', '1985-11-02', 'male', 'O+'],
    ['pp000000-0000-0000-0000-000000000003', 'sunita.nair@mediconnect.test', 'Sunita Nair', '1978-06-23', 'female', 'A-'],
    ['pp000000-0000-0000-0000-000000000004', 'rahul.verma@mediconnect.test', 'Rahul Verma', '1999-01-30', 'male', 'AB+'],
    ['pp000000-0000-0000-0000-000000000005', 'fatima.sheikh@mediconnect.test', 'Fatima Sheikh', '1970-09-09', 'female', 'B-'],
    ['pp000000-0000-0000-0000-000000000006', 'deepak.kumar@mediconnect.test', 'Deepak Kumar', '1988-03-17', 'male', 'O-'],
  ] as const;
  for (const [id, email, name, dob, gender, blood] of patients) {
    mkUser(id, email, name, 'patient', '+91 9800000010');
    insertRow('patients', { id, date_of_birth: dob, gender, blood_type: blood });
  }

  const p1 = patients[0][0]; const p2 = patients[1][0]; const p3 = patients[2][0]; const p4 = patients[3][0];

  // Consents
  for (const pid of [p1, p2, p3, p4]) insertRow('consents', { patient_id: pid, doctor_id: d1, scope: 'ehr_full', granted_at: new Date(Date.now() - 86400000 * 14).toISOString() });
  insertRow('consents', { patient_id: p1, doctor_id: d2, scope: 'ehr_full', granted_at: new Date(Date.now() - 86400000 * 10).toISOString() });
  insertRow('consents', { patient_id: patients[5][0], doctor_id: d2, scope: 'ehr_full', granted_at: new Date(Date.now() - 86400000 * 5).toISOString() });

  // EHR data
  insertRow('vitals', { patient_id: p1, doctor_id: d1, bp_systolic: 124, bp_diastolic: 80, pulse: 74, spo2: 99, temp_c: 36.7, weight_kg: 62, height_cm: 165, recorded_at: new Date(Date.now() - 86400000 * 10).toISOString() });
  insertRow('vitals', { patient_id: p1, doctor_id: d1, bp_systolic: 128, bp_diastolic: 84, pulse: 76, spo2: 98, temp_c: 36.8, weight_kg: 62, height_cm: 165, recorded_at: new Date(Date.now() - 86400000 * 3).toISOString() });
  insertRow('vitals', { patient_id: p2, doctor_id: d1, bp_systolic: 142, bp_diastolic: 92, pulse: 88, spo2: 96, temp_c: 37.1, weight_kg: 84, height_cm: 178, recorded_at: new Date().toISOString() });
  insertRow('conditions', { patient_id: p1, doctor_id: d1, code: 'R00.0', description: 'Sinus tachycardia, mild', clinical_status: 'active', onset_date: '2024-06-12' });
  insertRow('conditions', { patient_id: p2, doctor_id: d1, code: 'I10', description: 'Essential hypertension', clinical_status: 'active', onset_date: '2023-02-10' });
  insertRow('conditions', { patient_id: p2, doctor_id: d1, code: 'E11.9', description: 'Type 2 diabetes mellitus', clinical_status: 'active', onset_date: '2022-08-01' });
  insertRow('conditions', { patient_id: p3, doctor_id: d1, code: 'E03.9', description: 'Hypothyroidism', clinical_status: 'active', onset_date: '2020-05-14' });
  insertRow('allergies', { patient_id: p1, doctor_id: d1, substance: 'Penicillin', reaction: 'Skin rash', severity: 'moderate' });
  insertRow('allergies', { patient_id: p4, doctor_id: d1, substance: 'Peanuts', reaction: 'Anaphylaxis', severity: 'severe' });
  insertRow('lab_results', { patient_id: p1, doctor_id: d1, test_name: 'TSH (Thyroid Stimulating Hormone)', result_value: '2.1', unit: 'mIU/L', reference_range: '0.4-4.0', collected_at: new Date(Date.now() - 86400000 * 4).toISOString() });
  insertRow('lab_results', { patient_id: p2, doctor_id: d1, test_name: 'HbA1c', result_value: '7.8', unit: '%', reference_range: '4.0-5.6', collected_at: new Date().toISOString() });
  insertRow('lab_results', { patient_id: p2, doctor_id: d1, test_name: 'LDL cholesterol', result_value: '158', unit: 'mg/dL', reference_range: '< 100', collected_at: new Date().toISOString() });
  insertRow('medications', { patient_id: p1, doctor_id: d1, drug_name: 'Metoprolol 25mg', dosage: '1 tablet', frequency: 'twice daily', start_date: '2024-06-15' });
  insertRow('medications', { patient_id: p2, doctor_id: d1, drug_name: 'Amlodipine 5mg', dosage: '1 tablet', frequency: 'once daily', start_date: '2023-02-15' });
  insertRow('ehr_records', { patient_id: p1, doctor_id: d1, record_type: 'clinical_note', payload: { note: 'Resting ECG shows normal sinus rhythm at 76 bpm. Continue Metoprolol 25mg BID and monitor morning BP.', appointmentId: 'aa000000-0000-0000-0000-000000000001' } });

  // Completed appointment + prescription + paid invoice
  const apptId = 'aa000000-0000-0000-0000-000000000001';
  insertRow('appointments', { id: apptId, patient_id: p1, doctor_id: d1, slot_start: new Date(Date.now() - 86400000 * 3).toISOString(), duration_minutes: 30, status: 'COMPLETED', reason: 'Annual heart check-up', meeting_id: randomUUID() });
  const rxId = randomUUID();
  insertRow('prescriptions', { id: rxId, appointment_id: apptId, doctor_id: d1, patient_id: p1, diagnosis: 'Stable sinus tachycardia', drugs: [{ drugName: 'Metoprolol 25mg', dosage: '1 tablet', frequency: 'twice daily', durationDays: 30, instructions: 'after meals' }], notes: 'Review after 30 days.', issued_at: new Date(Date.now() - 86400000 * 3).toISOString() });
  insertRow('invoices', { appointment_id: apptId, patient_id: p1, amount: 800, status: 'PAID', paid_at: new Date(Date.now() - 86400000 * 2).toISOString(), stripe_payment_intent_id: 'pi_sandbox_demo' });

  // Confirmed appointment for today + unpaid invoice from earlier consult
  const apptConfirmed = 'aa000000-0000-0000-0000-000000000002';
  insertRow('appointments', { id: apptConfirmed, patient_id: p1, doctor_id: d1, slot_start: new Date(Date.now() + 3600000 * 2).toISOString(), duration_minutes: 30, status: 'CONFIRMED', reason: 'Medication & resting pulse review', meeting_id: randomUUID() });

  const apptUnpaid = 'aa000000-0000-0000-0000-000000000003';
  insertRow('appointments', { id: apptUnpaid, patient_id: p1, doctor_id: d2, slot_start: new Date(Date.now() - 86400000 * 7).toISOString(), duration_minutes: 30, status: 'COMPLETED', reason: 'Seasonal fatigue & lab panel', meeting_id: randomUUID() });
  insertRow('invoices', { appointment_id: apptUnpaid, patient_id: p1, amount: 500, status: 'UNPAID', paid_at: null, stripe_payment_intent_id: null });

  // Pending appointment
  insertRow('appointments', { patient_id: p2, doctor_id: d1, slot_start: new Date(Date.now() + 86400000).toISOString(), duration_minutes: 30, status: 'PENDING', reason: 'Blood pressure follow-up', meeting_id: randomUUID() });

  // Testing dashboard
  const suiteId = randomUUID();
  insertRow('test_suites', { id: suiteId, name: 'Release 1.0 Regression', description: 'Core flows across all modules', created_by: adminId });

  const cases = [
    ['Patient registers with valid details', 'auth', 'critical', 'functional', ['Open /register/patient', 'Fill valid details', 'Submit'], 'Account created; user can log in'],
    ['Patient login with wrong password rejected', 'auth', 'high', 'security', ['Open /login', 'Enter wrong password', 'Submit'], 'Error shown, no session created'],
    ['Doctor blocked before admin approval', 'rbac', 'critical', 'security', ['Login as pending doctor'], 'Login rejected with approval-pending message'],
    ['Patient books an available slot', 'appointments', 'critical', 'functional', ['Browse doctors', 'Pick slot', 'Book'], 'Appointment appears with status PENDING'],
    ['Double-booking same slot blocked', 'appointments', 'high', 'functional', ['Two patients book same slot'], 'Second booking rejected'],
    ['Patient cancels a pending appointment', 'appointments', 'medium', 'functional', ['Click Cancel'], 'Status becomes CANCELLED'],
    ['Doctor accepts and completes consultation', 'appointments', 'high', 'functional', ['Accept', 'Start', 'Complete'], 'Status transitions to COMPLETED'],
    ['Consent grants doctor EHR access', 'consent', 'critical', 'security', ['Patient grants consent', 'Doctor opens record'], 'Doctor sees EHR'],
    ['Revoking consent blocks doctor EHR access', 'consent', 'critical', 'security', ['Revoke consent', 'Doctor opens record'], '403 access denied'],
    ['EHR read without login returns 401', 'ehr', 'high', 'api', ['GET /api/ehr/:id without token'], '401 Unauthorized'],
    ['Prescription issued after consultation', 'prescriptions', 'critical', 'functional', ['Fill prescription form', 'Submit'], 'Prescription stored; PDF downloadable'],
    ['Invoice paid changes status to PAID', 'payments', 'high', 'functional', ['Click Pay (test)', 'Confirm'], 'Invoice status PAID'],
    ['FHIR Patient resource is valid R4', 'fhir', 'high', 'api', ['GET /api/fhir/Patient/:id'], 'JSON with resourceType=Patient'],
    ['FHIR bundle requires consent', 'fhir', 'high', 'security', ['GET /api/fhir/Bundle/:id without consent'], '403 denied'],
    ['Admin approves pending doctor', 'rbac', 'critical', 'functional', ['Open Doctor approvals', 'Click Approve'], 'Doctor status APPROVED'],
    ['Patient blocked from admin routes', 'rbac', 'critical', 'security', ['Navigate to /admin as patient'], '403 Forbidden'],
    ['Audit log records login events', 'audit', 'high', 'functional', ['Login', 'Check audit logs'], 'LOGIN entry with timestamp'],
    ['Test case creation persists to DB', 'testing-dashboard', 'high', 'functional', ['Create test case', 'Reload'], 'Case listed after reload'],
    ['Defect lifecycle NEW to CLOSED', 'testing-dashboard', 'medium', 'functional', ['Log defect', 'Move through statuses'], 'Status transitions saved'],
    ['Dashboard pass rate is computed live', 'testing-dashboard', 'high', 'functional', ['Open testing overview'], 'Pass rate matches actual execution data'],
  ];

  const caseIds: string[] = [];
  for (const [title, module, priority, type, steps, expected] of cases) {
    const id = randomUUID();
    caseIds.push(id);
    insertRow('test_cases', { id, suite_id: suiteId, title, module, priority, type, preconditions: '', steps, expected_result: expected, created_by: adminId });
  }

  // Test run with results
  const runId = randomUUID();
  insertRow('test_runs', { id: runId, suite_id: suiteId, run_by: adminId, status: 'COMPLETED', started_at: new Date().toISOString(), completed_at: new Date().toISOString() });
  caseIds.forEach((caseId, i) => {
    const status = i === 4 ? 'FAIL' : i === 13 ? 'FAIL' : i >= 17 ? 'NOT_RUN' : 'PASS';
    const actual = status === 'FAIL' ? 'Second booking was accepted unexpectedly' : status === 'PASS' ? 'As expected' : '';
    insertRow('test_executions', { run_id: runId, case_id: caseId, status, actual_result: actual, executed_by: adminId, executed_at: status !== 'NOT_RUN' ? new Date().toISOString() : null });
  });

  // Defects
  insertRow('defects', { case_id: caseIds[4], title: 'Double-booking check race condition', description: 'Concurrent bookings both succeed under load', severity: 'major', priority: 'high', status: 'NEW', steps_to_reproduce: '1. Open two browsers\n2. Book same slot simultaneously', created_by: adminId });
  insertRow('defects', { case_id: caseIds[13], title: 'FHIR bundle consent bypass via direct URL', description: 'Direct URL access returns data without checking consent row', severity: 'critical', priority: 'critical', status: 'ASSIGNED', steps_to_reproduce: '1. Revoke consent\n2. Access /api/fhir/Bundle/:id directly', created_by: adminId });

  // Audit logs
  insertRow('audit_logs', { user_id: adminId, role: 'admin', action: 'LOGIN', resource_type: 'user', resource_id: adminId, metadata: {}, occurred_at: new Date().toISOString() });
  insertRow('audit_logs', { user_id: d1, role: 'doctor', action: 'EHR_READ', resource_type: 'patient_ehr', resource_id: p1, metadata: { allowed: true }, occurred_at: new Date().toISOString() });
  insertRow('audit_logs', { user_id: p1, role: 'patient', action: 'CONSENT_GRANTED', resource_type: 'consent', resource_id: p1, metadata: { doctorId: d1 }, occurred_at: new Date().toISOString() });
  insertRow('audit_logs', { user_id: p1, role: 'patient', action: 'APPOINTMENT_BOOKED', resource_type: 'appointment', resource_id: apptId, metadata: {}, occurred_at: new Date().toISOString() });
  insertRow('audit_logs', { user_id: d1, role: 'doctor', action: 'PRESCRIPTION_ISSUED', resource_type: 'prescription', resource_id: rxId, metadata: {}, occurred_at: new Date().toISOString() });
}
