// apps/api/src/index.ts
import express from "express";
import cors from "cors";
import "dotenv/config";

// apps/api/src/routes/health.ts
import { Router } from "express";

// apps/api/src/lib/supabase.ts
import { createClient } from "@supabase/supabase-js";

// apps/api/src/lib/localdb.ts
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
var LOCAL_JWT_SECRET = process.env.LOCAL_JWT_SECRET ?? "mediconnect-local-jwt-secret-2024";
var store = {};
function getTable(name) {
  if (!store[name]) store[name] = /* @__PURE__ */ new Map();
  return store[name];
}
function allRows(name) {
  return Array.from(getTable(name).values());
}
function getById(name, id) {
  if (typeof id !== "string") return null;
  return getTable(name).get(id) ?? null;
}
function insertRow(name, row) {
  const id = row.id ?? randomUUID();
  const r = { ...row, id, created_at: row.created_at ?? (/* @__PURE__ */ new Date()).toISOString() };
  getTable(name).set(id, r);
  return r;
}
function upsertRow(name, row, conflictKey) {
  const existing = allRows(name).find((r) => r[conflictKey] === row[conflictKey]);
  if (existing) {
    const updated = { ...existing, ...row, id: existing.id };
    getTable(name).set(existing.id, updated);
    return updated;
  }
  return insertRow(name, row);
}
function hydrateRow(table, row, selectRaw) {
  if (!selectRaw || selectRaw === "*") return { ...row };
  const out = { ...row };
  if (table === "doctors" && selectRaw.includes("profiles")) {
    const profile = getById("profiles", row.id);
    if (selectRaw.includes("profiles!inner") && !profile) return null;
    out.profiles = profile ? { id: profile.id, display_name: profile.display_name, email: profile.email, phone: profile.phone } : null;
  }
  if (table === "patients" && selectRaw.includes("profiles")) {
    const profile = getById("profiles", row.id);
    out.profiles = profile ? { id: profile.id, display_name: profile.display_name, email: profile.email, phone: profile.phone } : null;
  }
  if (table === "appointments") {
    if (selectRaw.includes("patient:")) {
      const p = getById("profiles", row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name, email: p.email } : null;
    }
    if (selectRaw.includes("doctor:")) {
      const d = getById("profiles", row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name, email: d.email } : null;
    }
  }
  if (table === "consents") {
    if (selectRaw.includes("doctor:")) {
      const d = getById("profiles", row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name, email: d.email } : null;
    }
    if (selectRaw.includes("patient:")) {
      const p = getById("profiles", row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name, email: p.email } : null;
    }
  }
  if (table === "prescriptions") {
    if (selectRaw.includes("doctor:")) {
      const d = getById("profiles", row.doctor_id);
      out.doctor = d ? { id: d.id, display_name: d.display_name } : null;
    }
    if (selectRaw.includes("patient:")) {
      const p = getById("profiles", row.patient_id);
      out.patient = p ? { id: p.id, display_name: p.display_name } : null;
    }
  }
  if (table === "invoices" && selectRaw.includes("appointment:")) {
    const appt = getById("appointments", row.appointment_id);
    out.appointment = appt ? { id: appt.id, slot_start: appt.slot_start, reason: appt.reason, doctor_id: appt.doctor_id } : null;
  }
  if (table === "audit_logs" && selectRaw.includes("profiles")) {
    const p = getById("profiles", row.user_id);
    out.profiles = p ? { display_name: p.display_name } : null;
  }
  if (table === "test_cases" && selectRaw.includes("suites:")) {
    const s = getById("test_suites", row.suite_id);
    out.suites = s ? { id: s.id, name: s.name } : null;
  }
  if (table === "test_suites" && selectRaw.includes("test_cases(count)")) {
    const count = allRows("test_cases").filter((c) => c.suite_id === row.id).length;
    out.test_cases = [{ count }];
  }
  if (table === "test_runs") {
    if (selectRaw.includes("suites:")) {
      const s = getById("test_suites", row.suite_id);
      out.suites = s ? { name: s.name } : null;
    }
    if (selectRaw.includes("executions:")) {
      out.executions = allRows("test_executions").filter((e) => e.run_id === row.id).map((e) => ({ status: e.status }));
    }
  }
  if (table === "test_executions" && selectRaw.includes("test_cases")) {
    const tc = getById("test_cases", row.case_id);
    out.test_cases = tc ? {
      id: tc.id,
      title: tc.title,
      module: tc.module,
      priority: tc.priority,
      type: tc.type,
      steps: tc.steps,
      expected_result: tc.expected_result
    } : null;
  }
  if (table === "defects") {
    if (selectRaw.includes("cases:")) {
      const tc = getById("test_cases", row.case_id);
      out.cases = tc ? { title: tc.title, module: tc.module } : null;
    }
    if (selectRaw.includes("assignee:")) {
      const p = getById("profiles", row.assigned_to);
      out.assignee = p ? { id: p.id, display_name: p.display_name } : null;
    }
  }
  return out;
}
var Query = class {
  _table;
  _filters = [];
  _selectRaw = "*";
  _orderBy = null;
  _lim = null;
  _single = false;
  _maybeSingle = false;
  _insertData = null;
  _updateData = null;
  _deleteFlag = false;
  _upsertConflict = null;
  _countOnly = false;
  constructor(table) {
    this._table = table;
  }
  select(cols = "*", opts) {
    this._selectRaw = cols;
    if (opts?.head) this._countOnly = true;
    return this;
  }
  eq(col, val) {
    this._filters.push((r) => r[col] === val);
    return this;
  }
  neq(col, val) {
    this._filters.push((r) => r[col] !== val);
    return this;
  }
  gt(col, val) {
    this._filters.push((r) => r[col] > val);
    return this;
  }
  gte(col, val) {
    this._filters.push((r) => r[col] >= val);
    return this;
  }
  lt(col, val) {
    this._filters.push((r) => r[col] < val);
    return this;
  }
  lte(col, val) {
    this._filters.push((r) => r[col] <= val);
    return this;
  }
  like(col, pat) {
    const re = new RegExp(pat.replace(/%/g, ".*"), "i");
    this._filters.push((r) => re.test(String(r[col] ?? "")));
    return this;
  }
  ilike(col, pat) {
    return this.like(col, pat);
  }
  is(col, val) {
    if (val === null) this._filters.push((r) => r[col] == null);
    else this._filters.push((r) => r[col] === val);
    return this;
  }
  not(col, op, val) {
    if (op === "in") {
      const arr = String(val).replace(/[()""]/g, "").split(",").map((s) => s.trim());
      this._filters.push((r) => !arr.includes(String(r[col])));
    }
    return this;
  }
  in(col, vals) {
    this._filters.push((r) => vals.includes(r[col]));
    return this;
  }
  order(col, opts) {
    this._orderBy = { col, asc: opts?.ascending !== false };
    return this;
  }
  limit(n) {
    this._lim = n;
    return this;
  }
  single() {
    this._single = true;
    return this;
  }
  maybeSingle() {
    this._maybeSingle = true;
    return this;
  }
  insert(data) {
    this._insertData = data;
    return this;
  }
  update(data) {
    this._updateData = data;
    return this;
  }
  upsert(data, opts) {
    this._insertData = data;
    this._upsertConflict = opts?.onConflict ?? "id";
    return this;
  }
  delete() {
    this._deleteFlag = true;
    return this;
  }
  async throwOnError() {
    return this;
  }
  // Execute (ensures seed is complete before touching store)
  then(resolve, reject) {
    ensureSeeded().then(() => resolve(this._exec())).catch(reject);
  }
  async execute() {
    await ensureSeeded();
    return this._exec();
  }
  _exec() {
    if (this._insertData !== null && !this._upsertConflict) {
      const rows2 = Array.isArray(this._insertData) ? this._insertData : [this._insertData];
      const inserted = rows2.map((r) => insertRow(this._table, r));
      if (this._single || this._maybeSingle) return { data: inserted[0] ?? null, error: null };
      return { data: inserted, error: null };
    }
    if (this._insertData !== null && this._upsertConflict) {
      const rows2 = Array.isArray(this._insertData) ? this._insertData : [this._insertData];
      const upserted = rows2.map((r) => upsertRow(this._table, r, this._upsertConflict));
      if (this._single || this._maybeSingle) return { data: upserted[0] ?? null, error: null };
      return { data: upserted, error: null };
    }
    if (this._updateData !== null) {
      const rows2 = allRows(this._table).filter((r) => this._filters.every((f) => f(r)));
      const updatedRows = rows2.map((r) => {
        const updated = { ...r, ...this._updateData, id: r.id, updated_at: (/* @__PURE__ */ new Date()).toISOString() };
        getTable(this._table).set(r.id, updated);
        return updated;
      });
      if (this._single) return { data: updatedRows[0] ?? null, error: null };
      return { data: updatedRows, error: null };
    }
    if (this._deleteFlag) {
      const rows2 = allRows(this._table).filter((r) => this._filters.every((f) => f(r)));
      rows2.forEach((r) => getTable(this._table).delete(r.id));
      return { data: rows2, error: null };
    }
    let rows = allRows(this._table).filter((r) => this._filters.every((f) => f(r))).map((r) => hydrateRow(this._table, r, this._selectRaw)).filter((r) => r !== null);
    if (this._orderBy) {
      const { col, asc } = this._orderBy;
      rows.sort((a, b) => {
        const av = a[col] ?? "";
        const bv = b[col] ?? "";
        return asc ? av < bv ? -1 : av > bv ? 1 : 0 : av > bv ? -1 : av < bv ? 1 : 0;
      });
    }
    if (this._lim) rows = rows.slice(0, this._lim);
    if (this._countOnly) return { data: null, error: null, count: rows.length };
    if (this._single) return { data: rows[0] ?? null, error: null };
    if (this._maybeSingle) return { data: rows[0] ?? null, error: null };
    return { data: rows, error: null, count: rows.length };
  }
};
var localDb = {
  from: (table) => new Query(table),
  auth: {
    admin: {
      createUser: async (opts) => {
        await ensureSeeded();
        const existing = allRows("auth_users").find((u) => u.email === opts.email.toLowerCase());
        if (existing) return { data: null, error: { message: "User already registered", status: 422 } };
        const hash = await bcrypt.hash(opts.password, 10);
        const id = randomUUID();
        const user = insertRow("auth_users", {
          id,
          email: opts.email.toLowerCase(),
          encrypted_password: hash,
          email_confirmed_at: (/* @__PURE__ */ new Date()).toISOString(),
          raw_user_meta_data: opts.user_metadata ?? {}
        });
        return { data: { user }, error: null };
      },
      deleteUser: async (id) => {
        await ensureSeeded();
        getTable("auth_users").delete(id);
        return { data: {}, error: null };
      },
      listUsers: async () => {
        await ensureSeeded();
        return { data: { users: allRows("auth_users") }, error: null };
      },
      getUserById: async (id) => {
        await ensureSeeded();
        const user = getTable("auth_users").get(id);
        return { data: { user: user ?? null }, error: user ? null : { message: "Not found" } };
      }
    },
    getUser: async (token) => {
      await ensureSeeded();
      try {
        const payload = jwt.verify(token, LOCAL_JWT_SECRET);
        const user = getTable("auth_users").get(payload.sub);
        return { data: { user: user ?? null }, error: user ? null : { message: "No user" } };
      } catch {
        return { data: { user: null }, error: { message: "Invalid token" } };
      }
    },
    signInWithPassword: async (creds) => {
      await ensureSeeded();
      const user = allRows("auth_users").find((u) => u.email === creds.email.toLowerCase());
      if (!user) return { data: null, error: { message: "Invalid login credentials" } };
      const ok = await bcrypt.compare(creds.password, user.encrypted_password);
      if (!ok) return { data: null, error: { message: "Invalid login credentials" } };
      const accessToken = jwt.sign({ sub: user.id, email: user.email, role: "authenticated" }, LOCAL_JWT_SECRET, { expiresIn: 3600 });
      const refreshToken = jwt.sign({ sub: user.id, type: "refresh" }, LOCAL_JWT_SECRET, { expiresIn: "7d" });
      return { data: { session: { access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 }, user }, error: null };
    },
    refreshSession: async (opts) => {
      await ensureSeeded();
      try {
        const p = jwt.verify(opts.refresh_token, LOCAL_JWT_SECRET);
        const user = getTable("auth_users").get(p.sub);
        if (!user) return { data: null, error: { message: "User not found" } };
        const accessToken = jwt.sign({ sub: user.id, email: user.email, role: "authenticated" }, LOCAL_JWT_SECRET, { expiresIn: 3600 });
        const refreshToken = jwt.sign({ sub: user.id, type: "refresh" }, LOCAL_JWT_SECRET, { expiresIn: "7d" });
        return { data: { session: { access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 } }, error: null };
      } catch {
        return { data: null, error: { message: "Invalid refresh token" } };
      }
    }
  }
};
var seedPromise = null;
function ensureSeeded() {
  if (!seedPromise) seedPromise = _seedAll();
  return seedPromise;
}
async function _seedAll() {
  const PASSWORD = "Test1234";
  const sharedHash = await bcrypt.hash(PASSWORD, 8);
  const mkUser = (id, email2, name, role, phone2) => {
    insertRow("auth_users", { id, email: email2, encrypted_password: sharedHash, email_confirmed_at: (/* @__PURE__ */ new Date()).toISOString(), raw_user_meta_data: { full_name: name, role } });
    insertRow("profiles", { id, email: email2, role, display_name: name, phone: phone2 });
  };
  const adminId = "a0000000-0000-0000-0000-000000000001";
  mkUser(adminId, "admin@mediconnect.test", "System Administrator", "admin", "+91 9000000001");
  const d1 = "dd000000-0000-0000-0000-000000000001";
  const d2 = "dd000000-0000-0000-0000-000000000002";
  const d3 = "dd000000-0000-0000-0000-000000000003";
  const d4 = "dd000000-0000-0000-0000-000000000004";
  mkUser(d1, "mehta@mediconnect.test", "Anjali Mehta", "doctor", "+91 9000000010");
  mkUser(d2, "rao@mediconnect.test", "Vikram Rao", "doctor", "+91 9000000011");
  mkUser(d3, "iyer@mediconnect.test", "Lakshmi Iyer", "doctor", "+91 9000000012");
  mkUser(d4, "khan@mediconnect.test", "Imran Khan", "doctor", "+91 9000000013");
  insertRow("doctors", { id: d1, specialization: "Cardiology", license_number: "MCI-CARD-44101", years_experience: 12, consult_fee: 800, bio: "Interventional cardiologist focused on preventive heart care and lipid optimization.", approval_status: "APPROVED" });
  insertRow("doctors", { id: d2, specialization: "General Medicine", license_number: "MCI-GEN-55023", years_experience: 8, consult_fee: 500, bio: "Family medicine specialist with a focus on diabetes, hypertension, and longitudinal primary care.", approval_status: "APPROVED" });
  insertRow("doctors", { id: d3, specialization: "Dermatology", license_number: "MCI-DERM-33087", years_experience: 6, consult_fee: 600, bio: "Clinical and cosmetic dermatology, teledermatology triage, and chronic skin conditions.", approval_status: "APPROVED" });
  insertRow("doctors", { id: d4, specialization: "Pediatrics", license_number: "MCI-PED-77012", years_experience: 4, consult_fee: 450, bio: "Pediatric wellness and developmental care specialist awaiting credential verification.", approval_status: "PENDING" });
  const patients = [
    ["pp000000-0000-0000-0000-000000000001", "priya.sharma@mediconnect.test", "Priya Sharma", "1992-04-15", "female", "B+"],
    ["pp000000-0000-0000-0000-000000000002", "arjun.patel@mediconnect.test", "Arjun Patel", "1985-11-02", "male", "O+"],
    ["pp000000-0000-0000-0000-000000000003", "sunita.nair@mediconnect.test", "Sunita Nair", "1978-06-23", "female", "A-"],
    ["pp000000-0000-0000-0000-000000000004", "rahul.verma@mediconnect.test", "Rahul Verma", "1999-01-30", "male", "AB+"],
    ["pp000000-0000-0000-0000-000000000005", "fatima.sheikh@mediconnect.test", "Fatima Sheikh", "1970-09-09", "female", "B-"],
    ["pp000000-0000-0000-0000-000000000006", "deepak.kumar@mediconnect.test", "Deepak Kumar", "1988-03-17", "male", "O-"]
  ];
  for (const [id, email2, name, dob, gender, blood] of patients) {
    mkUser(id, email2, name, "patient", "+91 9800000010");
    insertRow("patients", { id, date_of_birth: dob, gender, blood_type: blood });
  }
  const p1 = patients[0][0];
  const p2 = patients[1][0];
  const p3 = patients[2][0];
  const p4 = patients[3][0];
  for (const pid of [p1, p2, p3, p4]) insertRow("consents", { patient_id: pid, doctor_id: d1, scope: "ehr_full", granted_at: new Date(Date.now() - 864e5 * 14).toISOString() });
  insertRow("consents", { patient_id: p1, doctor_id: d2, scope: "ehr_full", granted_at: new Date(Date.now() - 864e5 * 10).toISOString() });
  insertRow("consents", { patient_id: patients[5][0], doctor_id: d2, scope: "ehr_full", granted_at: new Date(Date.now() - 864e5 * 5).toISOString() });
  insertRow("vitals", { patient_id: p1, doctor_id: d1, bp_systolic: 124, bp_diastolic: 80, pulse: 74, spo2: 99, temp_c: 36.7, weight_kg: 62, height_cm: 165, recorded_at: new Date(Date.now() - 864e5 * 10).toISOString() });
  insertRow("vitals", { patient_id: p1, doctor_id: d1, bp_systolic: 128, bp_diastolic: 84, pulse: 76, spo2: 98, temp_c: 36.8, weight_kg: 62, height_cm: 165, recorded_at: new Date(Date.now() - 864e5 * 3).toISOString() });
  insertRow("vitals", { patient_id: p2, doctor_id: d1, bp_systolic: 142, bp_diastolic: 92, pulse: 88, spo2: 96, temp_c: 37.1, weight_kg: 84, height_cm: 178, recorded_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("conditions", { patient_id: p1, doctor_id: d1, code: "R00.0", description: "Sinus tachycardia, mild", clinical_status: "active", onset_date: "2024-06-12" });
  insertRow("conditions", { patient_id: p2, doctor_id: d1, code: "I10", description: "Essential hypertension", clinical_status: "active", onset_date: "2023-02-10" });
  insertRow("conditions", { patient_id: p2, doctor_id: d1, code: "E11.9", description: "Type 2 diabetes mellitus", clinical_status: "active", onset_date: "2022-08-01" });
  insertRow("conditions", { patient_id: p3, doctor_id: d1, code: "E03.9", description: "Hypothyroidism", clinical_status: "active", onset_date: "2020-05-14" });
  insertRow("allergies", { patient_id: p1, doctor_id: d1, substance: "Penicillin", reaction: "Skin rash", severity: "moderate" });
  insertRow("allergies", { patient_id: p4, doctor_id: d1, substance: "Peanuts", reaction: "Anaphylaxis", severity: "severe" });
  insertRow("lab_results", { patient_id: p1, doctor_id: d1, test_name: "TSH (Thyroid Stimulating Hormone)", result_value: "2.1", unit: "mIU/L", reference_range: "0.4-4.0", collected_at: new Date(Date.now() - 864e5 * 4).toISOString() });
  insertRow("lab_results", { patient_id: p2, doctor_id: d1, test_name: "HbA1c", result_value: "7.8", unit: "%", reference_range: "4.0-5.6", collected_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("lab_results", { patient_id: p2, doctor_id: d1, test_name: "LDL cholesterol", result_value: "158", unit: "mg/dL", reference_range: "< 100", collected_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("medications", { patient_id: p1, doctor_id: d1, drug_name: "Metoprolol 25mg", dosage: "1 tablet", frequency: "twice daily", start_date: "2024-06-15" });
  insertRow("medications", { patient_id: p2, doctor_id: d1, drug_name: "Amlodipine 5mg", dosage: "1 tablet", frequency: "once daily", start_date: "2023-02-15" });
  insertRow("ehr_records", { patient_id: p1, doctor_id: d1, record_type: "clinical_note", payload: { note: "Resting ECG shows normal sinus rhythm at 76 bpm. Continue Metoprolol 25mg BID and monitor morning BP.", appointmentId: "aa000000-0000-0000-0000-000000000001" } });
  const apptId = "aa000000-0000-0000-0000-000000000001";
  insertRow("appointments", { id: apptId, patient_id: p1, doctor_id: d1, slot_start: new Date(Date.now() - 864e5 * 3).toISOString(), duration_minutes: 30, status: "COMPLETED", reason: "Annual heart check-up", meeting_id: randomUUID() });
  const rxId = randomUUID();
  insertRow("prescriptions", { id: rxId, appointment_id: apptId, doctor_id: d1, patient_id: p1, diagnosis: "Stable sinus tachycardia", drugs: [{ drugName: "Metoprolol 25mg", dosage: "1 tablet", frequency: "twice daily", durationDays: 30, instructions: "after meals" }], notes: "Review after 30 days.", issued_at: new Date(Date.now() - 864e5 * 3).toISOString() });
  insertRow("invoices", { appointment_id: apptId, patient_id: p1, amount: 800, status: "PAID", paid_at: new Date(Date.now() - 864e5 * 2).toISOString(), stripe_payment_intent_id: "pi_sandbox_demo" });
  const apptConfirmed = "aa000000-0000-0000-0000-000000000002";
  insertRow("appointments", { id: apptConfirmed, patient_id: p1, doctor_id: d1, slot_start: new Date(Date.now() + 36e5 * 2).toISOString(), duration_minutes: 30, status: "CONFIRMED", reason: "Medication & resting pulse review", meeting_id: randomUUID() });
  const apptUnpaid = "aa000000-0000-0000-0000-000000000003";
  insertRow("appointments", { id: apptUnpaid, patient_id: p1, doctor_id: d2, slot_start: new Date(Date.now() - 864e5 * 7).toISOString(), duration_minutes: 30, status: "COMPLETED", reason: "Seasonal fatigue & lab panel", meeting_id: randomUUID() });
  insertRow("invoices", { appointment_id: apptUnpaid, patient_id: p1, amount: 500, status: "UNPAID", paid_at: null, stripe_payment_intent_id: null });
  insertRow("appointments", { patient_id: p2, doctor_id: d1, slot_start: new Date(Date.now() + 864e5).toISOString(), duration_minutes: 30, status: "PENDING", reason: "Blood pressure follow-up", meeting_id: randomUUID() });
  const suiteId = randomUUID();
  insertRow("test_suites", { id: suiteId, name: "Release 1.0 Regression", description: "Core flows across all modules", created_by: adminId });
  const cases = [
    ["Patient registers with valid details", "auth", "critical", "functional", ["Open /register/patient", "Fill valid details", "Submit"], "Account created; user can log in"],
    ["Patient login with wrong password rejected", "auth", "high", "security", ["Open /login", "Enter wrong password", "Submit"], "Error shown, no session created"],
    ["Doctor blocked before admin approval", "rbac", "critical", "security", ["Login as pending doctor"], "Login rejected with approval-pending message"],
    ["Patient books an available slot", "appointments", "critical", "functional", ["Browse doctors", "Pick slot", "Book"], "Appointment appears with status PENDING"],
    ["Double-booking same slot blocked", "appointments", "high", "functional", ["Two patients book same slot"], "Second booking rejected"],
    ["Patient cancels a pending appointment", "appointments", "medium", "functional", ["Click Cancel"], "Status becomes CANCELLED"],
    ["Doctor accepts and completes consultation", "appointments", "high", "functional", ["Accept", "Start", "Complete"], "Status transitions to COMPLETED"],
    ["Consent grants doctor EHR access", "consent", "critical", "security", ["Patient grants consent", "Doctor opens record"], "Doctor sees EHR"],
    ["Revoking consent blocks doctor EHR access", "consent", "critical", "security", ["Revoke consent", "Doctor opens record"], "403 access denied"],
    ["EHR read without login returns 401", "ehr", "high", "api", ["GET /api/ehr/:id without token"], "401 Unauthorized"],
    ["Prescription issued after consultation", "prescriptions", "critical", "functional", ["Fill prescription form", "Submit"], "Prescription stored; PDF downloadable"],
    ["Invoice paid changes status to PAID", "payments", "high", "functional", ["Click Pay (test)", "Confirm"], "Invoice status PAID"],
    ["FHIR Patient resource is valid R4", "fhir", "high", "api", ["GET /api/fhir/Patient/:id"], "JSON with resourceType=Patient"],
    ["FHIR bundle requires consent", "fhir", "high", "security", ["GET /api/fhir/Bundle/:id without consent"], "403 denied"],
    ["Admin approves pending doctor", "rbac", "critical", "functional", ["Open Doctor approvals", "Click Approve"], "Doctor status APPROVED"],
    ["Patient blocked from admin routes", "rbac", "critical", "security", ["Navigate to /admin as patient"], "403 Forbidden"],
    ["Audit log records login events", "audit", "high", "functional", ["Login", "Check audit logs"], "LOGIN entry with timestamp"],
    ["Test case creation persists to DB", "testing-dashboard", "high", "functional", ["Create test case", "Reload"], "Case listed after reload"],
    ["Defect lifecycle NEW to CLOSED", "testing-dashboard", "medium", "functional", ["Log defect", "Move through statuses"], "Status transitions saved"],
    ["Dashboard pass rate is computed live", "testing-dashboard", "high", "functional", ["Open testing overview"], "Pass rate matches actual execution data"]
  ];
  const caseIds = [];
  for (const [title, module, priority, type, steps, expected] of cases) {
    const id = randomUUID();
    caseIds.push(id);
    insertRow("test_cases", { id, suite_id: suiteId, title, module, priority, type, preconditions: "", steps, expected_result: expected, created_by: adminId });
  }
  const runId = randomUUID();
  insertRow("test_runs", { id: runId, suite_id: suiteId, run_by: adminId, status: "COMPLETED", started_at: (/* @__PURE__ */ new Date()).toISOString(), completed_at: (/* @__PURE__ */ new Date()).toISOString() });
  caseIds.forEach((caseId, i) => {
    const status = i === 4 ? "FAIL" : i === 13 ? "FAIL" : i >= 17 ? "NOT_RUN" : "PASS";
    const actual = status === "FAIL" ? "Second booking was accepted unexpectedly" : status === "PASS" ? "As expected" : "";
    insertRow("test_executions", { run_id: runId, case_id: caseId, status, actual_result: actual, executed_by: adminId, executed_at: status !== "NOT_RUN" ? (/* @__PURE__ */ new Date()).toISOString() : null });
  });
  insertRow("defects", { case_id: caseIds[4], title: "Double-booking check race condition", description: "Concurrent bookings both succeed under load", severity: "major", priority: "high", status: "NEW", steps_to_reproduce: "1. Open two browsers\n2. Book same slot simultaneously", created_by: adminId });
  insertRow("defects", { case_id: caseIds[13], title: "FHIR bundle consent bypass via direct URL", description: "Direct URL access returns data without checking consent row", severity: "critical", priority: "critical", status: "ASSIGNED", steps_to_reproduce: "1. Revoke consent\n2. Access /api/fhir/Bundle/:id directly", created_by: adminId });
  insertRow("audit_logs", { user_id: adminId, role: "admin", action: "LOGIN", resource_type: "user", resource_id: adminId, metadata: {}, occurred_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("audit_logs", { user_id: d1, role: "doctor", action: "EHR_READ", resource_type: "patient_ehr", resource_id: p1, metadata: { allowed: true }, occurred_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("audit_logs", { user_id: p1, role: "patient", action: "CONSENT_GRANTED", resource_type: "consent", resource_id: p1, metadata: { doctorId: d1 }, occurred_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("audit_logs", { user_id: p1, role: "patient", action: "APPOINTMENT_BOOKED", resource_type: "appointment", resource_id: apptId, metadata: {}, occurred_at: (/* @__PURE__ */ new Date()).toISOString() });
  insertRow("audit_logs", { user_id: d1, role: "doctor", action: "PRESCRIPTION_ISSUED", resource_type: "prescription", resource_id: rxId, metadata: {}, occurred_at: (/* @__PURE__ */ new Date()).toISOString() });
}

// apps/api/src/lib/supabase.ts
function isLocalMode() {
  const url = process.env.SUPABASE_URL ?? "";
  return !url.startsWith("https://") || url.includes("placeholder") || !url.includes("supabase.co");
}
var _client = null;
function getSupabaseAdmin() {
  if (isLocalMode()) {
    ensureSeeded().catch(() => {
    });
    return localDb;
  }
  if (!_client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    _client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  }
  return _client;
}
var supabaseUrl = () => process.env.SUPABASE_URL ?? "http://localhost:5434";
var supabaseAnonKey = () => process.env.SUPABASE_ANON_KEY ?? "local-anon-key";

// apps/api/src/routes/health.ts
var healthRouter = Router();
healthRouter.get("/health", async (_req, res) => {
  const result = { status: "ok", service: "telemed-api" };
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("profiles").select("id").limit(1);
    result.database = error ? `error: ${error.message}` : "connected";
  } catch (err) {
    result.database = err instanceof Error ? `error: ${err.message}` : "error";
  }
  res.json(result);
});

// apps/api/src/routes/auth.ts
import { Router as Router2 } from "express";

// packages/schemas/src/common.ts
import { z } from "zod";
var uuid = z.string().uuid("Must be a valid id");
var email = z.string().trim().toLowerCase().email("Enter a valid email address");
var password = z.string().min(8, "Password must be at least 8 characters").max(72, "Password too long").regex(/[A-Za-z]/, "Password must contain a letter").regex(/[0-9]/, "Password must contain a number");
var phone = z.string().trim().regex(/^\+?[0-9\s-]{7,15}$/, "Enter a valid phone number");
var isoDate = z.string().datetime({ offset: true });

// packages/schemas/src/auth.ts
import { z as z2 } from "zod";
var ROLES = ["patient", "doctor", "admin"];
var roleSchema = z2.enum(ROLES);
var patientRegisterSchema = z2.object({
  role: z2.literal("patient"),
  email,
  password,
  fullName: z2.string().trim().min(2, "Full name is required").max(100),
  phone,
  dateOfBirth: z2.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((d) => new Date(d) < /* @__PURE__ */ new Date(), "Date of birth must be in the past"),
  gender: z2.enum(["male", "female", "other", "prefer_not_to_say"]),
  bloodType: z2.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"]).default("unknown")
});
var doctorRegisterSchema = z2.object({
  role: z2.literal("doctor"),
  email,
  password,
  fullName: z2.string().trim().min(2, "Full name is required").max(100),
  phone,
  specialization: z2.string().trim().min(2, "Specialization is required").max(80),
  licenseNumber: z2.string().trim().min(4, "License number is required").max(40),
  yearsExperience: z2.coerce.number().int().min(0).max(60),
  consultFee: z2.coerce.number().min(0).max(1e4),
  bio: z2.string().trim().max(600).optional().default("")
});
var loginSchema = z2.object({
  email,
  password: z2.string().min(1, "Password is required")
});
var resetRequestSchema = z2.object({ email });
var profileUpdateSchema = z2.object({
  fullName: z2.string().trim().min(2).max(100).optional(),
  phone: phone.optional()
});
var doctorApprovalSchema = z2.object({
  doctorId: uuid,
  approve: z2.boolean()
});

// packages/schemas/src/appointments.ts
import { z as z3 } from "zod";
var APPOINTMENT_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "IN_CONSULT",
  "COMPLETED",
  "CANCELLED",
  "REJECTED"
];
var appointmentStatusSchema = z3.enum(APPOINTMENT_STATUSES);
var bookAppointmentSchema = z3.object({
  doctorId: uuid,
  slotStart: z3.string().datetime({ offset: true }),
  reason: z3.string().trim().min(3, "Describe the reason for your visit").max(400)
});
var updateAppointmentSchema = z3.object({
  status: appointmentStatusSchema
});

// packages/schemas/src/consent.ts
import { z as z4 } from "zod";
var grantConsentSchema = z4.object({
  doctorId: uuid,
  scope: z4.enum(["ehr_full", "consultation_only"]).default("ehr_full")
});
var consentIdSchema = z4.object({ consentId: uuid });

// packages/schemas/src/ehr.ts
import { z as z5 } from "zod";
var vitalsSchema = z5.object({
  patientId: z5.string().uuid(),
  weightKg: z5.coerce.number().min(1).max(400).optional(),
  heightCm: z5.coerce.number().min(30).max(260).optional(),
  bpSystolic: z5.coerce.number().int().min(50).max(300).optional(),
  bpDiastolic: z5.coerce.number().int().min(30).max(200).optional(),
  pulse: z5.coerce.number().int().min(20).max(250).optional(),
  tempC: z5.coerce.number().min(30).max(45).optional(),
  spo2: z5.coerce.number().int().min(50).max(100).optional(),
  recordedAt: z5.string().datetime({ offset: true }).optional()
}).refine(
  (v) => v.bpSystolic === void 0 || v.bpDiastolic === void 0 || v.bpSystolic > v.bpDiastolic,
  { message: "Systolic pressure must exceed diastolic" }
);
var conditionSchema = z5.object({
  patientId: z5.string().uuid(),
  code: z5.string().trim().min(2).max(20),
  description: z5.string().trim().min(3).max(200),
  clinicalStatus: z5.enum(["active", "recurrence", "relapse", "inactive", "remission", "resolved"]),
  onsetDate: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});
var allergySchema = z5.object({
  patientId: z5.string().uuid(),
  substance: z5.string().trim().min(2).max(120),
  reaction: z5.string().trim().min(2).max(200),
  severity: z5.enum(["mild", "moderate", "severe"])
});
var labResultSchema = z5.object({
  patientId: z5.string().uuid(),
  testName: z5.string().trim().min(2).max(120),
  resultValue: z5.string().trim().min(1).max(50),
  unit: z5.string().trim().max(30).optional(),
  referenceRange: z5.string().trim().max(60).optional(),
  collectedAt: z5.string().datetime({ offset: true }).optional()
});
var medicationSchema = z5.object({
  patientId: z5.string().uuid(),
  drugName: z5.string().trim().min(2).max(120),
  dosage: z5.string().trim().min(1).max(60),
  frequency: z5.string().trim().min(1).max(60),
  startDate: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z5.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});

// packages/schemas/src/prescriptions.ts
import { z as z6 } from "zod";
var drugSchema = z6.object({
  drugName: z6.string().trim().min(2, "Drug name required").max(120),
  dosage: z6.string().trim().min(1, "Dosage required").max(60),
  frequency: z6.string().trim().min(1, "Frequency required").max(60),
  durationDays: z6.coerce.number().int().min(1, "At least 1 day").max(365),
  instructions: z6.string().trim().max(300).optional().default("")
});
var prescriptionSchema = z6.object({
  appointmentId: uuid,
  patientId: uuid,
  diagnosis: z6.string().trim().min(3, "Diagnosis required").max(300),
  drugs: z6.array(drugSchema).min(1, "At least one medication is required").max(10),
  notes: z6.string().trim().max(500).optional().default("")
});

// packages/schemas/src/payments.ts
import { z as z7 } from "zod";
var createPaymentIntentSchema = z7.object({
  invoiceId: uuid
});
var INVOICE_STATUSES = ["UNPAID", "PAID", "REFUNDED", "FAILED"];
var invoiceStatusSchema = z7.enum(INVOICE_STATUSES);

// packages/schemas/src/testing.ts
import { z as z8 } from "zod";
var TEST_CASE_TYPES = [
  "functional",
  "security",
  "ui",
  "api",
  "performance",
  "usability"
];
var testCaseTypeSchema = z8.enum(TEST_CASE_TYPES);
var PRIORITIES = ["low", "medium", "high", "critical"];
var prioritySchema = z8.enum(PRIORITIES);
var testCaseSchema = z8.object({
  suiteId: uuid.optional(),
  title: z8.string().trim().min(3, "Title is required").max(150),
  module: z8.enum([
    "auth",
    "appointments",
    "consent",
    "video",
    "prescriptions",
    "payments",
    "ehr",
    "rbac",
    "audit",
    "fhir",
    "testing-dashboard"
  ]),
  priority: prioritySchema,
  type: testCaseTypeSchema,
  preconditions: z8.string().trim().max(500).optional().default(""),
  steps: z8.array(z8.string().trim().min(1).max(400)).min(1, "At least one step"),
  expectedResult: z8.string().trim().min(3, "Expected result is required").max(500)
});
var testSuiteSchema = z8.object({
  name: z8.string().trim().min(3).max(100),
  description: z8.string().trim().max(300).optional().default("")
});
var testRunSchema = z8.object({
  suiteId: uuid
});
var EXECUTION_STATUSES = ["PASS", "FAIL", "BLOCKED", "SKIPPED", "NOT_RUN"];
var executionStatusSchema = z8.enum(EXECUTION_STATUSES);
var testExecutionSchema = z8.object({
  runId: uuid,
  caseId: uuid,
  status: executionStatusSchema,
  actualResult: z8.string().trim().max(500).optional().default("")
});
var DEFECT_STATUSES = [
  "NEW",
  "ASSIGNED",
  "FIXED",
  "VERIFIED",
  "CLOSED",
  "REJECTED"
];
var defectStatusSchema = z8.enum(DEFECT_STATUSES);
var SEVERITIES = ["trivial", "minor", "major", "critical", "blocker"];
var severitySchema = z8.enum(SEVERITIES);
var defectSchema = z8.object({
  executionId: uuid.optional(),
  caseId: uuid.optional(),
  title: z8.string().trim().min(3, "Title is required").max(150),
  description: z8.string().trim().min(5, "Describe the defect").max(2e3),
  severity: severitySchema,
  priority: prioritySchema,
  stepsToReproduce: z8.string().trim().max(1e3).optional().default("")
});
var defectUpdateSchema = z8.object({
  status: defectStatusSchema,
  assignedTo: uuid.optional(),
  resolutionNotes: z8.string().trim().max(1e3).optional().default("")
});

// apps/api/src/lib/http.ts
import { ZodError } from "zod";
function badRequest(res, message, issues) {
  return res.status(400).json({ error: message, issues });
}
function unauthorized(res, message = "Authentication required") {
  return res.status(401).json({ error: message });
}
function forbidden(res, message = "You do not have permission for this action") {
  return res.status(403).json({ error: message });
}
function notFound(res, message = "Resource not found") {
  return res.status(404).json({ error: message });
}
function serverError(res, err) {
  console.error("[api]", err);
  return res.status(500).json({ error: "Internal server error" });
}
function parseBody(res, schema, body) {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      badRequest(res, "Validation failed", err.flatten());
      return null;
    }
    throw err;
  }
}

// apps/api/src/lib/audit.ts
async function writeAudit(params) {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("audit_logs").insert({
      user_id: params.userId,
      role: params.role,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      metadata: params.metadata ?? {}
    });
    if (error) console.error("[audit] insert failed:", error.message);
  } catch (err) {
    console.error("[audit] write error:", err);
  }
}

// apps/api/src/routes/auth.ts
import { createClient as createClient2 } from "@supabase/supabase-js";
var authRouter = Router2();
authRouter.post("/register", async (req, res) => {
  try {
    const body = req.body;
    const isPatient = body?.role === "patient";
    const isDoctor = body?.role === "doctor";
    const parsed = isPatient ? patientRegisterSchema.safeParse(body) : isDoctor ? doctorRegisterSchema.safeParse(body) : null;
    if (!parsed) return badRequest(res, 'role must be "patient" or "doctor"');
    if (!parsed.success) return badRequest(res, "Validation failed", parsed.error.flatten());
    const data = parsed.data;
    const supabase = getSupabaseAdmin();
    const { data: authUser, error: createErr } = await supabase.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName, role: data.role }
    });
    if (createErr) {
      return badRequest(res, createErr.message.includes("already") ? "An account with this email already exists" : createErr.message);
    }
    const userId = authUser.user.id;
    const { error: profileErr } = await supabase.from("profiles").insert({
      id: userId,
      email: data.email,
      role: data.role,
      display_name: data.fullName,
      phone: data.phone
    });
    if (profileErr) {
      await supabase.auth.admin.deleteUser(userId);
      return serverError(res, profileErr);
    }
    if (data.role === "patient") {
      const { error: patientErr } = await supabase.from("patients").insert({
        id: userId,
        date_of_birth: data.dateOfBirth,
        gender: data.gender,
        blood_type: data.bloodType
      });
      if (patientErr) {
        await supabase.auth.admin.deleteUser(userId);
        return serverError(res, patientErr);
      }
    } else {
      const { error: doctorErr } = await supabase.from("doctors").insert({
        id: userId,
        specialization: data.specialization,
        license_number: data.licenseNumber,
        years_experience: data.yearsExperience,
        consult_fee: data.consultFee,
        bio: data.bio,
        approval_status: "PENDING"
      });
      if (doctorErr) {
        await supabase.auth.admin.deleteUser(userId);
        return serverError(res, doctorErr);
      }
    }
    await writeAudit({ userId, role: data.role, action: data.role === "patient" ? "REGISTER_PATIENT" : "REGISTER_DOCTOR", resourceType: "user", resourceId: userId });
    res.status(201).json({
      message: data.role === "doctor" ? "Registration successful. Your account awaits administrator approval." : "Registration successful. You can now log in.",
      userId
    });
  } catch (err) {
    serverError(res, err);
  }
});
authRouter.post("/login", async (req, res) => {
  try {
    const parsed = parseBody(res, loginSchema, req.body);
    if (!parsed) return;
    let userId;
    let userEmail;
    let accessToken;
    let refreshToken;
    const expiresIn = 3600;
    if (isLocalMode()) {
      const { data, error } = await localDb.auth.signInWithPassword({ email: parsed.email, password: parsed.password });
      if (error || !data?.session) {
        await writeAudit({ userId: null, role: null, action: "LOGIN_FAILED", resourceType: "user", metadata: { email: parsed.email } });
        return unauthorized(res, "Invalid email or password");
      }
      userId = data.user.id;
      userEmail = data.user.email;
      accessToken = data.session.access_token;
      refreshToken = data.session.refresh_token;
    } else {
      const anon = createClient2(supabaseUrl(), supabaseAnonKey());
      const { data, error } = await anon.auth.signInWithPassword({ email: parsed.email, password: parsed.password });
      if (error || !data.session) {
        await writeAudit({ userId: null, role: null, action: "LOGIN_FAILED", resourceType: "user", metadata: { email: parsed.email } });
        return unauthorized(res, "Invalid email or password");
      }
      userId = data.user.id;
      userEmail = data.user.email ?? "";
      accessToken = data.session.access_token;
      refreshToken = data.session.refresh_token;
    }
    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase.from("profiles").select("role, display_name").eq("id", userId).single();
    if (!profile) return unauthorized(res, "No profile for this account");
    if (profile.role === "doctor") {
      const { data: doctor } = await supabase.from("doctors").select("approval_status").eq("id", userId).single();
      if (doctor && doctor.approval_status !== "APPROVED") {
        return forbidden(res, `Your doctor account is ${String(doctor.approval_status).toLowerCase()}. Please wait for administrator approval.`);
      }
    }
    await writeAudit({ userId, role: profile.role, action: "LOGIN", resourceType: "user", resourceId: userId });
    res.json({
      accessToken,
      refreshToken,
      expiresIn,
      user: { id: userId, email: userEmail, role: profile.role, fullName: profile.display_name }
    });
  } catch (err) {
    serverError(res, err);
  }
});
authRouter.post("/logout", async (req, res) => {
  const token = req.headers.authorization?.slice(7);
  if (token) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase.auth.getUser(token);
      if (data?.user) {
        await writeAudit({ userId: data.user.id, role: null, action: "LOGOUT", resourceType: "user", resourceId: data.user.id });
      }
    } catch {
    }
  }
  res.json({ message: "Logged out" });
});
authRouter.post("/refresh", async (req, res) => {
  try {
    const refreshToken = req.body?.refreshToken;
    if (typeof refreshToken !== "string" || !refreshToken) return badRequest(res, "refreshToken is required");
    if (isLocalMode()) {
      const { data: data2, error: error2 } = await localDb.auth.refreshSession({ refresh_token: refreshToken });
      if (error2 || !data2?.session) return unauthorized(res, "Session expired. Please log in again.");
      return res.json({ accessToken: data2.session.access_token, refreshToken: data2.session.refresh_token, expiresIn: 3600 });
    }
    const anon = createClient2(supabaseUrl(), supabaseAnonKey());
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) return unauthorized(res, "Session expired. Please log in again.");
    res.json({ accessToken: data.session.access_token, refreshToken: data.session.refresh_token, expiresIn: data.session.expires_in });
  } catch (err) {
    serverError(res, err);
  }
});
authRouter.post("/reset-request", async (req, res) => {
  res.json({ message: "If that email is registered, a reset link has been sent." });
});

// apps/api/src/routes/doctors.ts
import { Router as Router3 } from "express";

// apps/api/src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      unauthorized(res);
      return;
    }
    const token = header.slice(7);
    let userId;
    let userEmail;
    if (isLocalMode()) {
      let payload;
      try {
        payload = jwt2.verify(token, LOCAL_JWT_SECRET);
      } catch {
        unauthorized(res, "Invalid or expired session");
        return;
      }
      userId = payload.sub;
      userEmail = payload.email ?? "";
    } else {
      const supabase2 = getSupabaseAdmin();
      const { data: userData, error: userErr } = await supabase2.auth.getUser(token);
      if (userErr || !userData?.user) {
        unauthorized(res, "Invalid or expired session");
        return;
      }
      userId = userData.user.id;
      userEmail = userData.user.email ?? "";
    }
    const supabase = getSupabaseAdmin();
    const { data: profile } = await supabase.from("profiles").select("id, role, display_name, email").eq("id", userId).single();
    if (!profile) {
      unauthorized(res, "No profile found for this account");
      return;
    }
    req.user = { id: userId, email: profile.email || userEmail, role: profile.role, fullName: profile.display_name };
    next();
  } catch (err) {
    next(err);
  }
}

// apps/api/src/middleware/rbac.ts
function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) {
      forbidden(res, "Authentication middleware must run first");
      return;
    }
    if (!allowed.includes(req.user.role)) {
      forbidden(
        res,
        `This action requires role: ${allowed.join(" or ")} (you are ${req.user.role})`
      );
      return;
    }
    next();
  };
}

// apps/api/src/routes/doctors.ts
var doctorsRouter = Router3();
doctorsRouter.get("/", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("doctors").select(`
        id,
        specialization,
        license_number,
        years_experience,
        consult_fee,
        bio,
        approval_status,
        profiles!inner(id, display_name, email)
      `).eq("approval_status", "APPROVED");
    if (typeof req.query.specialty === "string" && req.query.specialty.trim()) {
      query = query.ilike("specialization", `%${req.query.specialty.trim()}%`);
    }
    const { data, error } = await query.order("id");
    if (error) return serverError(res, error);
    res.json({ doctors: data });
  } catch (err) {
    serverError(res, err);
  }
});
doctorsRouter.get("/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("doctors").select(`
        id,
        specialization,
        license_number,
        years_experience,
        consult_fee,
        bio,
        approval_status,
        profiles!inner(id, display_name, email, phone)
      `).eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Doctor not found");
    res.json({ doctor: data });
  } catch (err) {
    serverError(res, err);
  }
});
doctorsRouter.get("/:id/schedules", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("doctor_schedules").select("*").eq("doctor_id", req.params.id).eq("is_active", true);
    if (error) return serverError(res, error);
    res.json({ schedules: data ?? [] });
  } catch (err) {
    serverError(res, err);
  }
});
doctorsRouter.get("/:id/booked-slots", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("appointments").select("slot_start, status").eq("doctor_id", req.params.id).not("status", "in", '("CANCELLED","REJECTED")');
    if (error) return serverError(res, error);
    const bookedSlots = (data ?? []).map((a) => a.slot_start);
    res.json({ bookedSlots });
  } catch (err) {
    serverError(res, err);
  }
});
doctorsRouter.put(
  "/:id/approve",
  requireAuth,
  requireRole("admin"),
  async (req, res) => {
    try {
      const { approve } = req.body;
      if (typeof approve !== "boolean") return badRequest(res, '"approve" must be a boolean');
      const supabase = getSupabaseAdmin();
      const { data: existing } = await supabase.from("doctors").select("id").eq("id", req.params.id).single();
      if (!existing) return notFound(res, "Doctor not found");
      const { error } = await supabase.from("doctors").update({ approval_status: approve ? "APPROVED" : "REJECTED" }).eq("id", req.params.id);
      if (error) return serverError(res, error);
      await writeAudit({
        userId: req.user.id,
        role: req.user.role,
        action: approve ? "DOCTOR_APPROVED" : "DOCTOR_REJECTED",
        resourceType: "doctor",
        resourceId: req.params.id,
        metadata: { actingAdmin: req.user.id }
      });
      res.json({ message: `Doctor ${approve ? "approved" : "rejected"} successfully` });
    } catch (err) {
      serverError(res, err);
    }
  }
);
doctorsRouter.put(
  "/:id/schedule",
  requireAuth,
  requireRole("doctor"),
  async (req, res) => {
    try {
      if (req.user.id !== req.params.id) return forbidden(res, "Forbidden");
      const slots = req.body?.slots;
      if (!Array.isArray(slots)) return badRequest(res, '"slots" must be an array');
      const supabase = getSupabaseAdmin();
      await supabase.from("doctor_schedules").delete().eq("doctor_id", req.user.id);
      if (slots.length) {
        const { error } = await supabase.from("doctor_schedules").insert(
          slots.map((s) => ({
            doctor_id: req.user.id,
            day_of_week: s.day_of_week,
            start_time: s.start_time,
            end_time: s.end_time,
            is_active: true
          }))
        );
        if (error) return serverError(res, error);
      }
      res.json({ message: "Schedule updated" });
    } catch (err) {
      serverError(res, err);
    }
  }
);

// apps/api/src/routes/appointments.ts
import { Router as Router4 } from "express";
import { randomUUID as randomUUID2 } from "crypto";
var appointmentsRouter = Router4();
appointmentsRouter.use(requireAuth);
appointmentsRouter.get("/", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user;
    let query = supabase.from("appointments").select(`
      id, slot_start, duration_minutes, status, reason, meeting_id, created_at,
      patient:profiles!appointments_patient_id_fkey(id, display_name, email),
      doctor:profiles!appointments_doctor_id_fkey(id, display_name, email)
    `);
    if (user.role === "patient") query = query.eq("patient_id", user.id);
    else if (user.role === "doctor") query = query.eq("doctor_id", user.id);
    const { data, error } = await query.order("slot_start", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ appointments: data });
  } catch (err) {
    serverError(res, err);
  }
});
appointmentsRouter.get("/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("appointments").select(`
        id, slot_start, duration_minutes, status, reason, meeting_id, created_at,
        patient_id, doctor_id,
        patient:profiles!appointments_patient_id_fkey(id, display_name, email),
        doctor:profiles!appointments_doctor_id_fkey(id, display_name, email)
      `).eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Appointment not found");
    const user = req.user;
    const isOwner = user.role === "admin" || data.patient_id === user.id || data.doctor_id === user.id;
    if (!isOwner) return forbidden(res);
    res.json({ appointment: data });
  } catch (err) {
    serverError(res, err);
  }
});
appointmentsRouter.post("/", requireRole("patient"), async (req, res) => {
  try {
    const body = parseBody(res, bookAppointmentSchema, req.body);
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { data: doctor } = await supabase.from("doctors").select("id, approval_status").eq("id", body.doctorId).single();
    if (!doctor || doctor.approval_status !== "APPROVED") {
      return badRequest(res, "Doctor not found or not available");
    }
    const { data: clash } = await supabase.from("appointments").select("id").eq("doctor_id", body.doctorId).eq("slot_start", body.slotStart).not("status", "in", '("CANCELLED","REJECTED")').maybeSingle();
    if (clash) return badRequest(res, "That time slot is no longer available");
    const { data: appt, error } = await supabase.from("appointments").insert({
      patient_id: req.user.id,
      doctor_id: body.doctorId,
      slot_start: body.slotStart,
      duration_minutes: 30,
      status: "PENDING",
      reason: body.reason,
      meeting_id: randomUUID2()
    }).select().single();
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "APPOINTMENT_BOOKED",
      resourceType: "appointment",
      resourceId: appt.id,
      metadata: { doctorId: body.doctorId, slot: body.slotStart }
    });
    res.status(201).json({ appointment: appt });
  } catch (err) {
    serverError(res, err);
  }
});
appointmentsRouter.put("/:id", async (req, res) => {
  try {
    const { status } = req.body ?? {};
    const allowedStatuses = ["CONFIRMED", "IN_CONSULT", "COMPLETED", "CANCELLED", "REJECTED"];
    if (!allowedStatuses.includes(status)) {
      return badRequest(res, `status must be one of: ${allowedStatuses.join(", ")}`);
    }
    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase.from("appointments").select("id, patient_id, doctor_id, status").eq("id", req.params.id).single();
    if (fetchErr || !existing) return notFound(res, "Appointment not found");
    const user = req.user;
    if (user.role === "patient") {
      if (existing.patient_id !== user.id) return forbidden(res);
      if (status !== "CANCELLED") return forbidden(res, "Patients may only cancel appointments");
    } else if (user.role === "doctor") {
      if (existing.doctor_id !== user.id) return forbidden(res);
      if (!["CONFIRMED", "REJECTED", "IN_CONSULT", "COMPLETED"].includes(status)) {
        return forbidden(res, "Doctors may only confirm, reject, start, or complete consultations");
      }
    }
    const { error } = await supabase.from("appointments").update({ status }).eq("id", req.params.id);
    if (error) return serverError(res, error);
    if (status === "COMPLETED") {
      const { data: doctor } = await supabase.from("doctors").select("consult_fee").eq("id", existing.doctor_id).single();
      await supabase.from("invoices").upsert(
        {
          appointment_id: existing.id,
          patient_id: existing.patient_id,
          amount: doctor?.consult_fee ?? 500,
          status: "UNPAID"
        },
        { onConflict: "appointment_id" }
      );
    }
    await writeAudit({
      userId: user.id,
      role: user.role,
      action: "APPOINTMENT_STATUS_CHANGED",
      resourceType: "appointment",
      resourceId: existing.id,
      metadata: { from: existing.status, to: status }
    });
    res.json({ message: `Appointment ${status.toLowerCase()}` });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/consents.ts
import { Router as Router5 } from "express";
var consentsRouter = Router5();
consentsRouter.use(requireAuth);
consentsRouter.get("/", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user;
    let query = supabase.from("consents").select(`
        id, patient_id, doctor_id, scope, granted_at, revoked_at,
        doctor:profiles!consents_doctor_id_fkey(id, display_name, email),
        patient:profiles!consents_patient_id_fkey(id, display_name, email)
      `);
    if (user.role === "patient") query = query.eq("patient_id", user.id);
    else if (user.role === "doctor") query = query.eq("doctor_id", user.id);
    const { data, error } = await query.order("granted_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ consents: data });
  } catch (err) {
    serverError(res, err);
  }
});
async function hasActiveConsent(doctorId, patientId) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from("consents").select("id").eq("doctor_id", doctorId).eq("patient_id", patientId).is("revoked_at", null).maybeSingle();
  return !!data;
}
consentsRouter.post("/", requireRole("patient"), async (req, res) => {
  try {
    const body = parseBody(res, grantConsentSchema, req.body);
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { data: doctor } = await supabase.from("doctors").select("id, approval_status").eq("id", body.doctorId).single();
    if (!doctor || doctor.approval_status !== "APPROVED") {
      return badRequest(res, "Doctor not found or not approved");
    }
    const { data: existing } = await supabase.from("consents").select("id, revoked_at").eq("patient_id", req.user.id).eq("doctor_id", body.doctorId).maybeSingle();
    if (existing) {
      await supabase.from("consents").update({ revoked_at: null, scope: body.scope, granted_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", existing.id);
    } else {
      await supabase.from("consents").insert({
        patient_id: req.user.id,
        doctor_id: body.doctorId,
        scope: body.scope
      });
    }
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "CONSENT_GRANTED",
      resourceType: "consent",
      resourceId: existing?.id ?? null,
      metadata: { doctorId: body.doctorId, scope: body.scope }
    });
    res.status(201).json({ message: "Consent granted" });
  } catch (err) {
    serverError(res, err);
  }
});
consentsRouter.delete("/:id", requireRole("patient"), async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: consent } = await supabase.from("consents").select("id, patient_id").eq("id", req.params.id).maybeSingle();
    if (!consent) return notFound(res, "Consent not found");
    if (consent.patient_id !== req.user.id) return forbidden(res);
    await supabase.from("consents").update({ revoked_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", req.params.id);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "CONSENT_REVOKED",
      resourceType: "consent",
      resourceId: consent.id
    });
    res.json({ message: "Consent revoked" });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/ehr.ts
import { Router as Router6 } from "express";
var ehrRouter = Router6();
ehrRouter.use(requireAuth);
async function canReadEHR(viewer, patientId) {
  if (viewer.role === "admin") return true;
  if (viewer.role === "patient") return viewer.id === patientId;
  if (viewer.role === "doctor") return hasActiveConsent(viewer.id, patientId);
  return false;
}
ehrRouter.get("/:patientId", async (req, res) => {
  try {
    const patientId = req.params.patientId;
    const user = req.user;
    if (!await canReadEHR(user, patientId)) {
      await writeAudit({
        userId: user.id,
        role: user.role,
        action: "EHR_READ",
        resourceType: "patient_ehr",
        resourceId: patientId,
        metadata: { allowed: false }
      });
      return forbidden(res, "You do not have consent to view this patient record");
    }
    const supabase = getSupabaseAdmin();
    const [profile, vitals, conditions, allergies, labs, meds, records] = await Promise.all([
      supabase.from("patients").select("id, date_of_birth, gender, blood_type, profiles(display_name, email)").eq("id", patientId).single(),
      supabase.from("vitals").select("*").eq("patient_id", patientId).order("recorded_at", { ascending: false }),
      supabase.from("conditions").select("*").eq("patient_id", patientId).order("onset_date", { ascending: false }),
      supabase.from("allergies").select("*").eq("patient_id", patientId),
      supabase.from("lab_results").select("*").eq("patient_id", patientId).order("collected_at", { ascending: false }),
      supabase.from("medications").select("*").eq("patient_id", patientId).order("start_date", { ascending: false }),
      supabase.from("ehr_records").select("*").eq("patient_id", patientId).order("created_at", { ascending: false })
    ]);
    if (profile.error || !profile.data) return notFound(res, "Patient not found");
    await writeAudit({
      userId: user.id,
      role: user.role,
      action: "EHR_READ",
      resourceType: "patient_ehr",
      resourceId: patientId,
      metadata: { allowed: true }
    });
    res.json({
      patient: profile.data,
      vitals: vitals.data ?? [],
      conditions: conditions.data ?? [],
      allergies: allergies.data ?? [],
      labResults: labs.data ?? [],
      medications: meds.data ?? [],
      clinicalNotes: records.data ?? []
    });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/vitals", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const body = parseBody(res, vitalsSchema, { ...req.body, patientId });
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("vitals").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      weight_kg: body.weightKg,
      height_cm: body.heightCm,
      bp_systolic: body.bpSystolic,
      bp_diastolic: body.bpDiastolic,
      pulse: body.pulse,
      temp_c: body.tempC,
      spo2: body.spo2
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "vitals",
      resourceId: patientId
    });
    res.status(201).json({ message: "Vitals recorded" });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/conditions", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const body = parseBody(res, conditionSchema, { ...req.body, patientId });
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("conditions").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      code: body.code,
      description: body.description,
      clinical_status: body.clinicalStatus,
      onset_date: body.onsetDate
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "condition",
      resourceId: patientId
    });
    res.status(201).json({ message: "Condition recorded" });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/allergies", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const body = parseBody(res, allergySchema, { ...req.body, patientId });
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("allergies").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      substance: body.substance,
      reaction: body.reaction,
      severity: body.severity
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "allergy",
      resourceId: patientId
    });
    res.status(201).json({ message: "Allergy recorded" });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/labs", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const body = parseBody(res, labResultSchema, { ...req.body, patientId });
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("lab_results").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      test_name: body.testName,
      result_value: body.resultValue,
      unit: body.unit,
      reference_range: body.referenceRange,
      collected_at: body.collectedAt ?? (/* @__PURE__ */ new Date()).toISOString()
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "lab_result",
      resourceId: patientId
    });
    res.status(201).json({ message: "Lab result recorded" });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/medications", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const body = parseBody(res, medicationSchema, { ...req.body, patientId });
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("medications").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      drug_name: body.drugName,
      dosage: body.dosage,
      frequency: body.frequency,
      start_date: body.startDate,
      end_date: body.endDate
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "medication",
      resourceId: patientId
    });
    res.status(201).json({ message: "Medication recorded" });
  } catch (err) {
    serverError(res, err);
  }
});
ehrRouter.post("/:patientId/notes", requireRole("doctor"), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!await hasActiveConsent(req.user.id, patientId)) {
      return forbidden(res, "You need active consent to write to this patient record");
    }
    const note = req.body?.note;
    const appointmentId = req.body?.appointmentId;
    if (typeof note !== "string" || note.trim().length < 3) {
      return badRequest(res, "note must be at least 3 characters");
    }
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("ehr_records").insert({
      patient_id: patientId,
      doctor_id: req.user.id,
      record_type: "clinical_note",
      payload: { note: note.trim(), appointmentId: appointmentId ?? null }
    });
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "EHR_WRITE",
      resourceType: "clinical_note",
      resourceId: patientId
    });
    res.status(201).json({ message: "Note recorded" });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/prescriptions.ts
import { Router as Router7 } from "express";

// apps/api/src/lib/pdf.ts
import { Buffer } from "node:buffer";
async function buildPrescriptionPdf(input) {
  const PdfPrinter = (await import("pdfmake")).default;
  const fonts = {
    Helvetica: {
      normal: "Helvetica",
      bold: "Helvetica-Bold"
    }
  };
  const printer = new PdfPrinter(fonts);
  const docDefinition = {
    pageSize: "A4",
    pageMargins: 40,
    defaultStyle: { font: "Helvetica", fontSize: 11 },
    content: [
      { text: "MediConnect", style: "brand" },
      { text: "Electronic Prescription", style: "title" },
      {
        table: {
          widths: ["*", "*"],
          body: [
            [
              { text: `Patient: ${input.patientName}` },
              { text: `Doctor: ${input.doctorName}` }
            ],
            [
              { text: `Issued: ${new Date(input.issuedAt).toLocaleString()}` },
              { text: `Reference: ${input.id.slice(0, 8).toUpperCase()}` }
            ]
          ]
        },
        layout: "lightHorizontalLines"
      },
      { text: "Diagnosis", style: "section", margin: [0, 16, 0, 4] },
      { text: input.diagnosis },
      { text: "Medications", style: "section", margin: [0, 12, 0, 4] },
      {
        table: {
          headerRows: 1,
          widths: ["*", 70, 70, 60],
          body: [
            ["Medication", "Dosage", "Frequency", "Days"],
            ...input.drugs.map((d) => [
              d.drugName + (d.instructions ? `
${d.instructions}` : ""),
              d.dosage,
              d.frequency,
              String(d.durationDays)
            ])
          ]
        }
      },
      ...input.notes ? [{ text: "Notes", style: "section", margin: [0, 12, 0, 4] }, { text: input.notes }] : [],
      {
        text: "This prescription was generated electronically and is valid without a physical signature.",
        style: "footer",
        margin: [0, 24, 0, 0]
      }
    ],
    styles: {
      brand: { fontSize: 22, bold: true, color: "#0f766e", margin: [0, 0, 0, 4] },
      title: { fontSize: 14, color: "#334155", margin: [0, 0, 0, 12] },
      section: { fontSize: 12, bold: true },
      footer: { fontSize: 9, color: "#64748b" }
    }
  };
  return new Promise((resolve, reject) => {
    const chunks = [];
    const pdfDoc = printer.createPdfKitDocument(docDefinition);
    pdfDoc.on("data", (chunk) => chunks.push(chunk));
    pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
    pdfDoc.on("error", reject);
    pdfDoc.end();
  });
}

// apps/api/src/routes/prescriptions.ts
var prescriptionsRouter = Router7();
prescriptionsRouter.use(requireAuth);
prescriptionsRouter.get("/", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user;
    let query = supabase.from("prescriptions").select(`
      id, appointment_id, patient_id, doctor_id, diagnosis, drugs, notes, issued_at, pdf_url,
      doctor:profiles!prescriptions_doctor_id_fkey(id, display_name),
      patient:profiles!prescriptions_patient_id_fkey(id, display_name)
    `);
    if (user.role === "patient") query = query.eq("patient_id", user.id);
    else if (user.role === "doctor") query = query.eq("doctor_id", user.id);
    const { data, error } = await query.order("issued_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ prescriptions: data });
  } catch (err) {
    serverError(res, err);
  }
});
prescriptionsRouter.get("/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("prescriptions").select("*").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Prescription not found");
    const user = req.user;
    if (user.role !== "admin" && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json({ prescription: data });
  } catch (err) {
    serverError(res, err);
  }
});
prescriptionsRouter.post("/", requireRole("doctor"), async (req, res) => {
  try {
    const body = parseBody(res, prescriptionSchema, req.body);
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { data: appt } = await supabase.from("appointments").select("id, doctor_id, patient_id, status").eq("id", body.appointmentId).single();
    if (!appt) return notFound(res, "Appointment not found");
    if (appt.doctor_id !== req.user.id) return forbidden(res, "Not your appointment");
    if (appt.status !== "COMPLETED" && appt.status !== "IN_CONSULT") {
      return forbidden(res, "Prescriptions can only be issued for completed consultations");
    }
    if (appt.patient_id !== body.patientId) return forbidden(res, "Patient mismatch");
    if (!await hasActiveConsent(req.user.id, body.patientId)) {
      return forbidden(res, "Active patient consent is required");
    }
    const { data: rx, error } = await supabase.from("prescriptions").insert({
      appointment_id: body.appointmentId,
      doctor_id: req.user.id,
      patient_id: body.patientId,
      diagnosis: body.diagnosis,
      drugs: body.drugs,
      notes: body.notes
    }).select().single();
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "PRESCRIPTION_ISSUED",
      resourceType: "prescription",
      resourceId: rx.id,
      metadata: { patientId: body.patientId, drugCount: body.drugs.length }
    });
    res.status(201).json({ prescription: rx });
  } catch (err) {
    serverError(res, err);
  }
});
prescriptionsRouter.get("/:id/pdf", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: rx, error } = await supabase.from("prescriptions").select("*").eq("id", req.params.id).single();
    if (error || !rx) return notFound(res, "Prescription not found");
    const user = req.user;
    if (user.role !== "admin" && rx.patient_id !== user.id && rx.doctor_id !== user.id) {
      return forbidden(res);
    }
    const [doctor, patient] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", rx.doctor_id).single(),
      supabase.from("patients").select("id, profiles(display_name)").eq("id", rx.patient_id).single()
    ]);
    const pdfBuffer = await buildPrescriptionPdf({
      id: rx.id,
      issuedAt: rx.issued_at,
      diagnosis: rx.diagnosis,
      drugs: rx.drugs ?? [],
      notes: rx.notes ?? "",
      doctorName: doctor.data?.display_name ?? "Unknown doctor",
      patientName: (() => {
        const prof = patient.data?.profiles;
        return (Array.isArray(prof) ? prof[0]?.display_name : prof?.display_name) ?? "Unknown patient";
      })()
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="prescription-${rx.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/payments.ts
import { Router as Router8 } from "express";
var paymentsRouter = Router8();
paymentsRouter.use(requireAuth);
paymentsRouter.get("/invoices", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user;
    if (user.role === "doctor") {
      const { data: appts } = await supabase.from("appointments").select("id, slot_start").eq("doctor_id", user.id);
      const ids = (appts ?? []).map((a) => a.id);
      const { data: invoices, error: error2 } = ids.length ? await supabase.from("invoices").select("id, appointment_id, patient_id, amount, status, paid_at, created_at, appointment:appointments!invoices_appointment_id_fkey(id, slot_start)").in("appointment_id", ids).order("created_at", { ascending: false }) : { data: [], error: null };
      if (error2) return serverError(res, error2);
      return res.json({ invoices });
    }
    let query = supabase.from("invoices").select(`
      id, appointment_id, patient_id, amount, status, paid_at, created_at,
      appointment:appointments!invoices_appointment_id_fkey(id, slot_start)
    `);
    if (user.role === "patient") query = query.eq("patient_id", user.id);
    const { data, error } = await query.order("created_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ invoices: data });
  } catch (err) {
    serverError(res, err);
  }
});
paymentsRouter.post("/intent", requireRole("patient"), async (req, res) => {
  try {
    const body = parseBody(res, createPaymentIntentSchema, req.body);
    if (!body) return;
    const supabase = getSupabaseAdmin();
    const { data: invoice } = await supabase.from("invoices").select("*").eq("id", body.invoiceId).single();
    if (!invoice) return notFound(res, "Invoice not found");
    if (invoice.patient_id !== req.user.id) return forbidden(res);
    if (invoice.status === "PAID") return badRequest(res, "Invoice already paid");
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (stripeKey && stripeKey.startsWith("sk_test_")) {
      const stripe = (await import("stripe")).default;
      const client = new stripe(stripeKey);
      const intent = await client.paymentIntents.create({
        amount: Math.round(invoice.amount * 100),
        currency: "inr",
        metadata: { invoiceId: invoice.id, patientId: req.user.id },
        automatic_payment_methods: { enabled: true }
      });
      await supabase.from("invoices").update({ stripe_payment_intent_id: intent.id }).eq("id", invoice.id);
      await writeAudit({
        userId: req.user.id,
        role: req.user.role,
        action: "PAYMENT_INITIATED",
        resourceType: "invoice",
        resourceId: invoice.id,
        metadata: { gateway: "stripe_test", intentId: intent.id, amount: invoice.amount }
      });
      return res.json({ mode: "stripe_test", clientSecret: intent.client_secret, invoiceId: invoice.id });
    }
    const intentId = `pi_sandbox_${Date.now()}`;
    await supabase.from("invoices").update({ stripe_payment_intent_id: intentId }).eq("id", invoice.id);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "PAYMENT_INITIATED",
      resourceType: "invoice",
      resourceId: invoice.id,
      metadata: { gateway: "sandbox_test", intentId, amount: invoice.amount }
    });
    res.json({ mode: "sandbox_test", clientSecret: `${intentId}_secret_test`, invoiceId: invoice.id, amount: invoice.amount });
  } catch (err) {
    serverError(res, err);
  }
});
paymentsRouter.post("/confirm", requireRole("patient"), async (req, res) => {
  try {
    const invoiceId = req.body?.invoiceId;
    const intentId = req.body?.paymentIntentId;
    if (typeof invoiceId !== "string" || typeof intentId !== "string") {
      return badRequest(res, "invoiceId and paymentIntentId are required");
    }
    const supabase = getSupabaseAdmin();
    const { data: invoice } = await supabase.from("invoices").select("*").eq("id", invoiceId).single();
    if (!invoice) return notFound(res, "Invoice not found");
    if (invoice.patient_id !== req.user.id) return forbidden(res);
    if (invoice.stripe_payment_intent_id !== intentId) {
      return badRequest(res, "Payment intent does not match this invoice");
    }
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    let verified = false;
    if (invoice.stripe_payment_intent_id.startsWith("pi_") && !invoice.stripe_payment_intent_id.startsWith("pi_sandbox_") && stripeKey) {
      const stripe = (await import("stripe")).default;
      const client = new stripe(stripeKey);
      const intent = await client.paymentIntents.retrieve(intentId);
      verified = intent.status === "succeeded";
    } else {
      verified = true;
    }
    if (!verified) return badRequest(res, "Payment has not succeeded yet");
    await supabase.from("invoices").update({ status: "PAID", paid_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", invoiceId);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: "PAYMENT_COMPLETED",
      resourceType: "invoice",
      resourceId: invoiceId,
      metadata: { amount: invoice.amount, intentId }
    });
    res.json({ message: "Payment successful", invoiceId });
  } catch (err) {
    serverError(res, err);
  }
});
paymentsRouter.post("/webhook", async (req, res) => {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!stripeKey || !webhookSecret) {
      return res.status(501).json({ error: "Stripe not configured" });
    }
    const stripe = (await import("stripe")).default;
    const client = new stripe(stripeKey);
    const signature = req.headers["stripe-signature"];
    if (!signature) return badRequest(res, "Missing stripe-signature header");
    let event;
    try {
      const raw = req.rawBody;
      event = client.webhooks.constructEvent(raw ?? req.body, signature, webhookSecret);
    } catch {
      return res.status(400).json({ error: "Invalid signature" });
    }
    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object;
      const invoiceId = intent.metadata?.invoiceId;
      if (invoiceId) {
        const supabase = getSupabaseAdmin();
        await supabase.from("invoices").update({ status: "PAID", paid_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", invoiceId);
        await writeAudit({
          userId: null,
          role: "system",
          action: "PAYMENT_COMPLETED",
          resourceType: "invoice",
          resourceId: invoiceId,
          metadata: { intentId: intent.id, via: "webhook" }
        });
      }
    }
    res.json({ received: true });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/fhir.ts
import { Router as Router9 } from "express";

// apps/api/src/lib/fhir-mapper.ts
var FHIR_NS = "https://mediconnect.example/fhir";
function toFhirPatient(patient, profile) {
  return {
    resourceType: "Patient",
    id: patient.id,
    meta: { profile: ["http://hl7.org/fhir/StructureDefinition/Patient"] },
    identifier: [
      { system: `${FHIR_NS}/patient-id`, value: patient.id }
    ],
    active: true,
    name: [{ text: profile?.display_name ?? "Unknown", family: (profile?.display_name ?? "").split(" ").slice(-1)[0], given: (profile?.display_name ?? "").split(" ").slice(0, -1) }],
    gender: patient.gender === "prefer_not_to_say" ? "unknown" : patient.gender,
    birthDate: patient.date_of_birth
  };
}
function toFhirPractitioner(doctor, profile) {
  return {
    resourceType: "Practitioner",
    id: doctor.id,
    identifier: [
      { system: `${FHIR_NS}/license`, value: doctor.license_number }
    ],
    active: doctor.approval_status === "APPROVED",
    name: [{ text: profile?.display_name ?? "Unknown" }],
    qualification: [
      {
        code: { text: doctor.specialization },
        issuer: { display: "Medical Council (synthetic)" }
      }
    ]
  };
}
function toFhirAppointment(appt) {
  const statusMap = {
    PENDING: "proposed",
    CONFIRMED: "booked",
    IN_CONSULT: "fulfilled",
    COMPLETED: "fulfilled",
    CANCELLED: "cancelled",
    REJECTED: "declined"
  };
  return {
    resourceType: "Appointment",
    id: appt.id,
    status: statusMap[appt.status] ?? "proposed",
    start: appt.slot_start,
    minutesDuration: appt.duration_minutes,
    participant: [
      { actor: { reference: `Patient/${appt.patient_id}` }, status: "accepted" },
      { actor: { reference: `Practitioner/${appt.doctor_id}` }, status: "accepted" }
    ],
    description: appt.reason
  };
}
function toFhirEncounter(appt) {
  return {
    resourceType: "Encounter",
    id: appt.id,
    status: appt.status === "COMPLETED" ? "finished" : "in-progress",
    class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "VR", display: "virtual" },
    subject: { reference: `Patient/${appt.patient_id}` },
    participant: [{ individual: { reference: `Practitioner/${appt.doctor_id}` } }],
    appointment: [{ reference: `Appointment/${appt.id}` }],
    period: { start: appt.slot_start }
  };
}
function toFhirObservationVital(vital) {
  const components = [];
  if (vital.bp_systolic != null && vital.bp_diastolic != null) {
    components.push(
      {
        code: { coding: [{ system: "http://loinc.org", code: "8480-6", display: "Systolic blood pressure" }] },
        valueQuantity: { value: vital.bp_systolic, unit: "mmHg", system: "http://unitsofmeasure.org", code: "mm[Hg]" }
      },
      {
        code: { coding: [{ system: "http://loinc.org", code: "8462-4", display: "Diastolic blood pressure" }] },
        valueQuantity: { value: vital.bp_diastolic, unit: "mmHg", system: "http://unitsofmeasure.org", code: "mm[Hg]" }
      }
    );
  }
  if (vital.pulse != null) {
    components.push({
      code: { coding: [{ system: "http://loinc.org", code: "8867-4", display: "Heart rate" }] },
      valueQuantity: { value: vital.pulse, unit: "/min", system: "http://unitsofmeasure.org", code: "/min" }
    });
  }
  if (vital.spo2 != null) {
    components.push({
      code: { coding: [{ system: "http://loinc.org", code: "59408-5", display: "Oxygen saturation" }] },
      valueQuantity: { value: vital.spo2, unit: "%", system: "http://unitsofmeasure.org", code: "%" }
    });
  }
  return {
    resourceType: "Observation",
    id: vital.id,
    status: "final",
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }] }],
    code: { text: "Vital signs panel" },
    subject: { reference: `Patient/${vital.patient_id}` },
    effectiveDateTime: vital.recorded_at,
    component: components
  };
}
function toFhirObservationLab(lab) {
  return {
    resourceType: "Observation",
    id: lab.id,
    status: "final",
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }] }],
    code: { text: lab.test_name },
    subject: { reference: `Patient/${lab.patient_id}` },
    effectiveDateTime: lab.collected_at,
    valueString: `${lab.result_value}${lab.unit ? " " + lab.unit : ""}`,
    referenceRange: lab.reference_range ? [{ text: lab.reference_range }] : void 0
  };
}
function toFhirCondition(cond) {
  const statusMap = {
    active: "active",
    recurrence: "recurrence",
    relapse: "relapse",
    inactive: "inactive",
    remission: "remission",
    resolved: "resolved"
  };
  return {
    resourceType: "Condition",
    id: cond.id,
    clinicalStatus: {
      coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: statusMap[cond.clinical_status] ?? "active" }]
    },
    code: { coding: [{ code: cond.code }], text: cond.description },
    subject: { reference: `Patient/${cond.patient_id}` },
    onsetDateTime: cond.onset_date
  };
}
function toFhirAllergy(allergy) {
  const sevMap = { mild: "mild", moderate: "moderate", severe: "severe" };
  return {
    resourceType: "AllergyIntolerance",
    id: allergy.id,
    clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }] },
    code: { text: allergy.substance },
    patient: { reference: `Patient/${allergy.patient_id}` },
    reaction: [{ manifestation: [{ text: allergy.reaction }] }],
    criticality: sevMap[allergy.severity] ?? "unable-to-assess"
  };
}
function toFhirMedicationRequest(rx, drug, index) {
  return {
    resourceType: "MedicationRequest",
    id: `${rx.id}-${index}`,
    status: "active",
    intent: "order",
    medicationCodeableConcept: { text: drug.drugName },
    subject: { reference: `Patient/${rx.patient_id}` },
    requester: { reference: `Practitioner/${rx.doctor_id}` },
    authoredOn: rx.issued_at,
    dosageInstruction: [
      {
        text: `${drug.dosage}, ${drug.frequency}, for ${drug.durationDays} days`,
        timing: { repeat: { boundsDuration: { value: drug.durationDays, unit: "d", code: "d", system: "http://unitsofmeasure.org" } } }
      }
    ]
  };
}
function toFhirConsent(consent) {
  return {
    resourceType: "Consent",
    id: consent.id,
    status: consent.revoked_at ? "inactive" : "active",
    scope: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/consentscope", code: "patient-privacy" }] },
    category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "IDSCL", display: "information disclosure" }] }],
    patient: { reference: `Patient/${consent.patient_id}` },
    performer: [{ reference: `Patient/${consent.patient_id}` }],
    provision: {
      type: "permit",
      actor: [{ role: { text: "healthcare provider" }, reference: { reference: `Practitioner/${consent.doctor_id}` } }],
      period: { start: consent.granted_at, end: consent.revoked_at ?? void 0 }
    }
  };
}
function toFhirBundle(resources) {
  return {
    resourceType: "Bundle",
    id: `bundle-${Date.now()}`,
    type: "collection",
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    entry: resources.map((r) => ({ fullUrl: `${FHIR_NS}/${r.resourceType}/${r.id}`, resource: r }))
  };
}

// apps/api/src/routes/fhir.ts
var fhirRouter = Router9();
fhirRouter.use(requireAuth);
async function viewerCanAccessPatient(viewer, patientId) {
  if (viewer.role === "admin") return true;
  if (viewer.role === "patient") return viewer.id === patientId;
  if (viewer.role === "doctor") return hasActiveConsent(viewer.id, patientId);
  return false;
}
fhirRouter.get("/metadata", (_req, res) => {
  res.json({
    resourceType: "CapabilityStatement",
    status: "active",
    date: (/* @__PURE__ */ new Date()).toISOString(),
    kind: "instance",
    software: { name: "MediConnect FHIR facade", version: "0.1.0" },
    fhirVersion: "4.0.1",
    format: ["json"],
    rest: [
      {
        mode: "server",
        resource: ["Patient", "Practitioner", "Appointment", "Encounter", "Observation", "Condition", "AllergyIntolerance", "MedicationRequest", "Consent"].map((r) => ({
          type: r,
          interaction: [{ code: "read" }]
        }))
      }
    ]
  });
});
fhirRouter.get("/Patient/:id", async (req, res) => {
  try {
    const user = req.user;
    if (!await viewerCanAccessPatient(user, req.params.id)) return forbidden(res, "Consent required");
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("patients").select("id, date_of_birth, gender, blood_type, profiles(display_name)").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Patient not found");
    res.json(toFhirPatient(data, data.profiles));
  } catch (err) {
    serverError(res, err);
  }
});
fhirRouter.get("/Practitioner/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("doctors").select("id, license_number, specialization, approval_status, profiles(display_name)").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Practitioner not found");
    res.json(toFhirPractitioner(data, data.profiles));
  } catch (err) {
    serverError(res, err);
  }
});
fhirRouter.get("/Appointment/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("appointments").select("*").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Appointment not found");
    const user = req.user;
    if (user.role !== "admin" && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json(toFhirAppointment(data));
  } catch (err) {
    serverError(res, err);
  }
});
fhirRouter.get("/Encounter/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("appointments").select("*").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Encounter not found");
    const user = req.user;
    if (user.role !== "admin" && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json(toFhirEncounter(data));
  } catch (err) {
    serverError(res, err);
  }
});
fhirRouter.get("/Bundle/:patientId", async (req, res) => {
  try {
    const user = req.user;
    if (!await viewerCanAccessPatient(user, req.params.patientId)) {
      await writeAudit({
        userId: user.id,
        role: user.role,
        action: "FHIR_EXPORT",
        resourceType: "fhir_bundle",
        resourceId: req.params.patientId,
        metadata: { allowed: false }
      });
      return forbidden(res, "Consent required for FHIR export");
    }
    const supabase = getSupabaseAdmin();
    const pid = req.params.patientId;
    const [patient, appts, vitals, labs, conditions, allergies, prescriptions, consents] = await Promise.all([
      supabase.from("patients").select("id, date_of_birth, gender, blood_type, profiles(display_name)").eq("id", pid).single(),
      supabase.from("appointments").select("*").eq("patient_id", pid).order("slot_start", { ascending: false }),
      supabase.from("vitals").select("*").eq("patient_id", pid).order("recorded_at", { ascending: false }).limit(50),
      supabase.from("lab_results").select("*").eq("patient_id", pid).order("collected_at", { ascending: false }).limit(50),
      supabase.from("conditions").select("*").eq("patient_id", pid),
      supabase.from("allergies").select("*").eq("patient_id", pid),
      supabase.from("prescriptions").select("*").eq("patient_id", pid),
      supabase.from("consents").select("*").eq("patient_id", pid)
    ]);
    if (patient.error || !patient.data) return notFound(res, "Patient not found");
    const resources = [
      toFhirPatient(patient.data, patient.data.profiles)
    ];
    for (const c of consents.data ?? []) resources.push(toFhirConsent(c));
    for (const a of appts.data ?? []) {
      resources.push(toFhirAppointment(a));
      if (a.status === "COMPLETED" || a.status === "IN_CONSULT") resources.push(toFhirEncounter(a));
    }
    for (const v of vitals.data ?? []) resources.push(toFhirObservationVital(v));
    for (const l of labs.data ?? []) resources.push(toFhirObservationLab(l));
    for (const c of conditions.data ?? []) resources.push(toFhirCondition(c));
    for (const a of allergies.data ?? []) resources.push(toFhirAllergy(a));
    for (const rx of prescriptions.data ?? []) {
      const drugs = rx.drugs ?? [];
      drugs.forEach((d, i) => resources.push(toFhirMedicationRequest(rx, d, i)));
    }
    await writeAudit({
      userId: user.id,
      role: user.role,
      action: "FHIR_EXPORT",
      resourceType: "fhir_bundle",
      resourceId: pid,
      metadata: { allowed: true, resourceCount: resources.length }
    });
    res.json(toFhirBundle(resources));
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/admin.ts
import { Router as Router10 } from "express";
var adminRouter = Router10();
adminRouter.use(requireAuth, requireRole("admin"));
adminRouter.get("/overview", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const [patients, doctors, pendingDoctors, appts, paidInvoices, openDefects] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "patient"),
      supabase.from("doctors").select("id", { count: "exact", head: true }).eq("approval_status", "APPROVED"),
      supabase.from("doctors").select("id", { count: "exact", head: true }).eq("approval_status", "PENDING"),
      supabase.from("appointments").select("id, status, slot_start"),
      supabase.from("invoices").select("amount, status").eq("status", "PAID"),
      supabase.from("defects").select("id, status")
    ]);
    const apptRows = appts.data ?? [];
    const paidRows = paidInvoices.data ?? [];
    res.json({
      counts: {
        patients: patients.count ?? 0,
        doctors: doctors.count ?? 0,
        pendingDoctors: pendingDoctors.count ?? 0,
        appointments: apptRows.length
      },
      appointmentsByStatus: apptRows.reduce((acc, a) => {
        acc[a.status] = (acc[a.status] ?? 0) + 1;
        return acc;
      }, {}),
      revenue: paidRows.reduce((sum, i) => sum + (i.amount ?? 0), 0),
      openDefects: (openDefects.data ?? []).filter((d) => !["CLOSED", "REJECTED"].includes(d.status)).length
    });
  } catch (err) {
    serverError(res, err);
  }
});
adminRouter.get("/users", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("profiles").select("id, email, role, display_name, created_at");
    if (typeof req.query.role === "string" && req.query.role) query = query.eq("role", req.query.role);
    const { data, error } = await query.order("created_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ users: data });
  } catch (err) {
    serverError(res, err);
  }
});
adminRouter.get("/pending-doctors", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("doctors").select(`
        id, specialization, license_number, years_experience, consult_fee, bio, approval_status,
        profiles!inner(id, display_name, email, phone)
      `).eq("approval_status", "PENDING");
    if (error) return serverError(res, error);
    res.json({ doctors: data });
  } catch (err) {
    serverError(res, err);
  }
});
adminRouter.put("/doctors/:id/approval", async (req, res) => {
  try {
    const parsed = parseBody(res, doctorApprovalSchema, { doctorId: req.params.id, approve: req.body?.approve });
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("doctors").update({ approval_status: parsed.approve ? "APPROVED" : "REJECTED" }).eq("id", parsed.doctorId);
    if (error) return serverError(res, error);
    await writeAudit({
      userId: req.user.id,
      role: req.user.role,
      action: parsed.approve ? "DOCTOR_APPROVED" : "DOCTOR_REJECTED",
      resourceType: "doctor",
      resourceId: parsed.doctorId
    });
    res.json({ message: `Doctor ${parsed.approve ? "approved" : "rejected"}` });
  } catch (err) {
    serverError(res, err);
  }
});
adminRouter.get("/audit-logs", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("audit_logs").select("id, user_id, role, action, resource_type, resource_id, metadata, occurred_at, profiles(display_name)").order("occurred_at", { ascending: false }).limit(500);
    if (typeof req.query.action === "string" && req.query.action) query = query.eq("action", req.query.action);
    if (typeof req.query.role === "string" && req.query.role) query = query.eq("role", req.query.role);
    if (typeof req.query.userId === "string" && req.query.userId) query = query.eq("user_id", req.query.userId);
    if (typeof req.query.from === "string" && req.query.from) query = query.gte("occurred_at", req.query.from);
    if (typeof req.query.to === "string" && req.query.to) query = query.lte("occurred_at", req.query.to);
    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ logs: data });
  } catch (err) {
    serverError(res, err);
  }
});
adminRouter.get("/analytics", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const [appts, invoices, logins] = await Promise.all([
      supabase.from("appointments").select("slot_start, status"),
      supabase.from("invoices").select("amount, status, paid_at"),
      supabase.from("audit_logs").select("action, occurred_at").eq("action", "LOGIN")
    ]);
    const byWeek = {};
    const weekOf = (iso) => {
      const d = new Date(iso);
      const day = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - day);
      return d.toISOString().slice(0, 10);
    };
    for (const a of appts.data ?? []) {
      const w = byWeek[weekOf(a.slot_start)] ??= { appointments: 0, revenue: 0, logins: 0 };
      w.appointments += 1;
    }
    for (const i of invoices.data ?? []) {
      if (i.status === "PAID" && i.paid_at) {
        const w = byWeek[weekOf(i.paid_at)] ??= { appointments: 0, revenue: 0, logins: 0 };
        w.revenue += i.amount ?? 0;
      }
    }
    for (const l of logins.data ?? []) {
      const w = byWeek[weekOf(l.occurred_at)] ??= { appointments: 0, revenue: 0, logins: 0 };
      w.logins += 1;
    }
    res.json({
      weekly: Object.entries(byWeek).sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ week, ...v }))
    });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/routes/testing.ts
import { Router as Router11 } from "express";
var testingRouter = Router11();
testingRouter.use(requireAuth, requireRole("admin"));
testingRouter.get("/overview", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const [cases, suites, runs, executions, defects] = await Promise.all([
      supabase.from("test_cases").select("id, module, priority, type"),
      supabase.from("test_suites").select("id", { count: "exact", head: true }),
      supabase.from("test_runs").select("id, status, started_at, completed_at, suite_id"),
      supabase.from("test_executions").select("id, run_id, case_id, status, executed_at"),
      supabase.from("defects").select("id, severity, status, created_at")
    ]);
    const caseRows = cases.data ?? [];
    const execRows = executions.data ?? [];
    const defectRows = defects.data ?? [];
    const passed = execRows.filter((e) => e.status === "PASS").length;
    const failed = execRows.filter((e) => e.status === "FAIL").length;
    const blocked = execRows.filter((e) => e.status === "BLOCKED").length;
    const byModule = {};
    const caseById = new Map(caseRows.map((c) => [c.id, c]));
    for (const e of execRows) {
      const mod = caseById.get(e.case_id)?.module ?? "unknown";
      const m = byModule[mod] ??= { total: 0, passed: 0, failed: 0 };
      m.total += 1;
      if (e.status === "PASS") m.passed += 1;
      if (e.status === "FAIL") m.failed += 1;
    }
    const openDefects = defectRows.filter(
      (d) => !["CLOSED", "REJECTED"].includes(d.status)
    ).length;
    res.json({
      totals: {
        cases: caseRows.length,
        suites: suites.count ?? 0,
        runs: (runs.data ?? []).length,
        executions: execRows.length,
        passed,
        failed,
        blocked,
        defects: defectRows.length,
        openDefects,
        passRate: execRows.length ? +(passed / execRows.length * 100).toFixed(1) : 0
      },
      byModule,
      defectDensity: caseRows.length ? +(defectRows.length / caseRows.length).toFixed(2) : 0
    });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/suites", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_suites").select("id, name, description, created_at, test_cases(count)").order("created_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ suites: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.post("/suites", async (req, res) => {
  try {
    const parsed = parseBody(res, testSuiteSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_suites").insert({ name: parsed.name, description: parsed.description, created_by: req.user.id }).select().single();
    if (error) return serverError(res, error);
    res.status(201).json({ suite: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/cases", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("test_cases").select("*, suites:test_suites(id, name)").order("created_at", { ascending: false });
    if (typeof req.query.module === "string" && req.query.module) query = query.eq("module", req.query.module);
    if (typeof req.query.priority === "string" && req.query.priority) query = query.eq("priority", req.query.priority);
    if (typeof req.query.suiteId === "string" && req.query.suiteId) query = query.eq("suite_id", req.query.suiteId);
    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ cases: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/cases/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_cases").select("*, suites:test_suites(id, name)").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Test case not found");
    res.json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.post("/cases", async (req, res) => {
  try {
    const parsed = parseBody(res, testCaseSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_cases").insert({
      suite_id: parsed.suiteId ?? null,
      title: parsed.title,
      module: parsed.module,
      priority: parsed.priority,
      type: parsed.type,
      preconditions: parsed.preconditions,
      steps: parsed.steps,
      expected_result: parsed.expectedResult,
      created_by: req.user.id
    }).select().single();
    if (error) return serverError(res, error);
    res.status(201).json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.put("/cases/:id", async (req, res) => {
  try {
    const parsed = parseBody(res, testCaseSchema, { ...req.body, suiteId: req.body?.suiteId || void 0 });
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_cases").update({
      suite_id: parsed.suiteId ?? null,
      title: parsed.title,
      module: parsed.module,
      priority: parsed.priority,
      type: parsed.type,
      preconditions: parsed.preconditions,
      steps: parsed.steps,
      expected_result: parsed.expectedResult
    }).eq("id", req.params.id).select().single();
    if (error) return serverError(res, error);
    res.json({ testCase: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.delete("/cases/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("test_cases").delete().eq("id", req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: "Test case deleted" });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/runs", async (_req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_runs").select(`
        id, suite_id, status, started_at, completed_at,
        suites:test_suites(name),
        executions:test_executions(status)
      `).order("started_at", { ascending: false });
    if (error) return serverError(res, error);
    res.json({ runs: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.post("/runs", async (req, res) => {
  try {
    const parsed = parseBody(res, testRunSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { data: suite } = await supabase.from("test_suites").select("id").eq("id", parsed.suiteId).single();
    if (!suite) return notFound(res, "Test suite not found");
    const { data: run, error } = await supabase.from("test_runs").insert({ suite_id: parsed.suiteId, run_by: req.user.id, status: "RUNNING" }).select().single();
    if (error) return serverError(res, error);
    const { data: cases } = await supabase.from("test_cases").select("id").eq("suite_id", parsed.suiteId);
    if (cases?.length) {
      await supabase.from("test_executions").insert(
        cases.map((c) => ({ run_id: run.id, case_id: c.id, status: "NOT_RUN" }))
      );
    }
    res.status(201).json({ run });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.put("/runs/:id/complete", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: execs } = await supabase.from("test_executions").select("status").eq("run_id", req.params.id);
    const unfinished = (execs ?? []).some((e) => e.status === "NOT_RUN");
    const { error } = await supabase.from("test_runs").update({ status: unfinished ? "PARTIAL" : "COMPLETED", completed_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: unfinished ? "Run closed with unexecuted cases" : "Run completed" });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/runs/:id/executions", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("test_executions").select("*, test_cases(id, title, module, priority, type, steps, expected_result)").eq("run_id", req.params.id).order("created_at");
    if (error) return serverError(res, error);
    res.json({ executions: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.put("/executions/:id", async (req, res) => {
  try {
    const { status, actualResult } = req.body ?? {};
    if (!["PASS", "FAIL", "BLOCKED", "SKIPPED"].includes(status)) {
      return badRequest(res, "status must be PASS, FAIL, BLOCKED, or SKIPPED");
    }
    if (actualResult != null && typeof actualResult !== "string") {
      return badRequest(res, "actualResult must be a string");
    }
    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase.from("test_executions").select("id, run_id, case_id").eq("id", req.params.id).single();
    if (!existing) return notFound(res, "Execution not found");
    const { error } = await supabase.from("test_executions").update({
      status,
      actual_result: actualResult ?? "",
      executed_by: req.user.id,
      executed_at: (/* @__PURE__ */ new Date()).toISOString()
    }).eq("id", req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: `Execution recorded: ${status}` });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/defects", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    let query = supabase.from("defects").select(`
        id, title, description, severity, priority, status, steps_to_reproduce,
        resolution_notes, created_at, updated_at,
        case_id, execution_id,
        cases:test_cases(title, module),
        assignee:profiles!defects_assigned_to_fkey(id, display_name)
      `).order("created_at", { ascending: false });
    if (typeof req.query.status === "string" && req.query.status) query = query.eq("status", req.query.status);
    const { data, error } = await query;
    if (error) return serverError(res, error);
    res.json({ defects: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.get("/defects/:id", async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from("defects").select("*").eq("id", req.params.id).single();
    if (error || !data) return notFound(res, "Defect not found");
    res.json({ defect: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.post("/defects", async (req, res) => {
  try {
    const parsed = parseBody(res, defectSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    if (parsed.executionId) {
      const { data: exec } = await supabase.from("test_executions").select("id, case_id").eq("id", parsed.executionId).single();
      if (!exec) return notFound(res, "Linked execution not found");
    }
    const { data, error } = await supabase.from("defects").insert({
      execution_id: parsed.executionId ?? null,
      case_id: parsed.caseId ?? null,
      title: parsed.title,
      description: parsed.description,
      severity: parsed.severity,
      priority: parsed.priority,
      steps_to_reproduce: parsed.stepsToReproduce,
      status: "NEW",
      created_by: req.user.id
    }).select().single();
    if (error) return serverError(res, error);
    res.status(201).json({ defect: data });
  } catch (err) {
    serverError(res, err);
  }
});
testingRouter.put("/defects/:id", async (req, res) => {
  try {
    const parsed = parseBody(res, defectUpdateSchema, req.body);
    if (!parsed) return;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("defects").update({
      status: parsed.status,
      assigned_to: parsed.assignedTo ?? null,
      resolution_notes: parsed.resolutionNotes,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    }).eq("id", req.params.id);
    if (error) return serverError(res, error);
    res.json({ message: "Defect updated" });
  } catch (err) {
    serverError(res, err);
  }
});

// apps/api/src/index.ts
var app = express();
app.disable("x-powered-by");
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN ?? "http://localhost:5173").split(","),
    credentials: true
  })
);
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);
app.use("/api", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/doctors", doctorsRouter);
app.use("/api/appointments", appointmentsRouter);
app.use("/api/consents", consentsRouter);
app.use("/api/ehr", ehrRouter);
app.use("/api/prescriptions", prescriptionsRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/fhir", fhirRouter);
app.use("/api/admin", adminRouter);
app.use("/api/testing", testingRouter);
app.use("/api", (_req, res) => res.status(404).json({ error: "API route not found" }));
app.use((err, _req, res, _next) => {
  console.error("[api] unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});
var port = Number(process.env.API_PORT ?? 3001);
if (false) {
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}
var index_default = app;
export {
  index_default as default
};
