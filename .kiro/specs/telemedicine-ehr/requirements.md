# Requirements — Telemedicine & E-Health Records Application (Testing Capstone)

## 1. Purpose
A full-stack telemedicine and electronic health record (EHR) web application that doubles as a software-testing capstone. The application is fully functional (no mock data, no dead buttons) and includes a built-in Software Testing Dashboard for test case management, execution, reporting, and defect tracking.

## 2. Stakeholders & Roles
| Role | Capabilities |
|---|---|
| Patient | Register/login, book/cancel appointments, grant/revoke consent, join video consultation, view EHR, view/pay invoices, view e-prescriptions |
| Doctor | Register (admin approval), login, manage availability, accept/complete consultations, write notes, issue e-prescriptions, view consented EHR |
| Admin | Approve doctors, manage users, view audit logs, view analytics, manage test dashboard |
| Tester/QA | Use the testing dashboard: manage test cases, log executions, record pass/fail, file defects |

## 3. Functional Requirements

### FR-1 Authentication & Registration
- FR-1.1 Email/password registration for patients using Supabase Auth.
- FR-1.2 Doctor registration with profile, specialization, license number; account inactive until admin approval.
- FR-1.3 Login with role-based redirect (patient/doctor/admin).
- FR-1.4 Password reset via email.
- FR-1.5 Session persistence and secure logout.

### FR-2 Appointments
- FR-2.1 Patient browses doctors (filter by specialty, availability).
- FR-2.2 Patient books an appointment slot; slot locking prevents double booking.
- FR-2.3 Patient cancels appointments; doctor accepts/rejects/completes appointments.
- FR-2.4 Status lifecycle: PENDING → CONFIRMED → IN_CONSULT → COMPLETED / CANCELLED.

### FR-3 Consent Management
- FR-3.1 Patient grants/revokes consent per doctor (or per consultation) for EHR access.
- FR-3.2 Doctors can only open EHR for patients with active consent.
- FR-3.3 Consent changes are auditable (who, when, scope).

### FR-4 Video Consultation
- FR-4.1 1:1 WebRTC video call inside the consultation at the appointed time.
- FR-4.2 Both parties must be authenticated and linked to the appointment.
- FR-4.3 Call start/end recorded in audit log and on the appointment.

### FR-5 E-Prescription
- FR-5.1 Doctor creates a prescription (drug, dosage, frequency, duration, notes) after a completed consultation.
- FR-5.2 Prescription has an immutable identifier, issued-at timestamp, and issuing doctor.
- FR-5.3 Patient views their prescriptions; PDF export.

### FR-6 Payments (Test Mode)
- FR-6.1 Invoice generated on consultation completion with a fixed consultation fee.
- FR-6.2 Test-mode payment gateway (Stripe test keys or a sandboxed mock gateway clearly marked TEST) with webhook/receipt verification.
- FR-6.3 Payment status tracked: UNPAID → PAID / REFUNDED (test).

### FR-7 Electronic Health Records
- FR-7.1 Structured records: conditions, allergies, medications, lab results, vitals, documents.
- FR-7.2 Records are synthetic only (seeded synthetic patient generator).
- FR-7.3 Versioning/append-only: medical data is never destructively edited; corrections are new entries.

### FR-8 Role-Based Access Control (RBAC)
- FR-8.1 Enforced server-side via database row-level security (RLS) plus an API authorization layer.
- FR-8.2 Roles: patient, doctor, admin. No client-side-only authorization.

### FR-9 Audit Logging
- FR-9.1 Every security-relevant event is logged: login, failed login, consent change, EHR read, prescription issue, payment, role/admin actions.
- FR-9.2 Logs are immutable (append-only) and queryable by admins with filters.

### FR-10 HL7 FHIR R4 Interoperability
- FR-10.1 EHR entities mapped to FHIR resources: Patient, Practitioner, Appointment, Encounter, Observation, MedicationRequest, Condition, AllergyIntolerance, Consent, DocumentReference.
- FR-10.2 REST endpoints export records as FHIR R4 JSON (e.g., `/fhir/Patient/:id`).
- FR-10.3 FHIR bundle export per patient (consent-checked).

### FR-11 Software Testing Dashboard
- FR-11.1 Test case CRUD: ID, title, module, priority, preconditions, steps, expected result, type (functional/security/UI/API/performance).
- FR-11.2 Test suites/runs: group cases, execute, record actual result, pass/fail, evidence, executor, timestamp.
- FR-11.3 Reports: pass/fail summary, per-module coverage, defect density, execution trend.
- FR-11.4 Defect tracking: defect CRUD linked to test case/execution, severity, priority, status lifecycle (NEW → ASSIGNED → FIXED → VERIFIED → CLOSED / REJECTED), screenshots/notes.
- FR-11.5 Dashboard restricted to admin/tester roles.

## 4. Non-Functional Requirements
- NFR-1 Responsive UI (mobile → desktop), professional clinical styling.
- NFR-2 All secrets via environment variables; never committed.
- NFR-3 Input validation on client and server (zod schemas shared).
- NFR-4 HTTPS-only deployment on Vercel; secure cookies for sessions.
- NFR-5 Accessibility basics (labels, contrast, keyboard navigation).
- NFR-6 Synthetic patient data only; no real PHI.

## 5. Testing Capstone Deliverables
- TD-1 Test plan document.
- TD-2 60+ test cases across all modules (sample; managed in the dashboard).
- TD-3 Manual + automated test evidence (Playwright smoke/E2E, Vitest unit tests).
- TD-4 Defect log with lifecycle tracking.
- TD-5 Traceability: requirement ↔ test case ↔ defect.
- TD-6 Final test summary report (generated from dashboard data, not hardcoded).

## 6. Constraints
- Stack fixed: React + TypeScript + Tailwind (frontend), Node.js (API layer), Supabase Postgres + Auth, Vercel.
- Real persistence; no localStorage-as-database, no hardcoded results.
- Every form and button must be wired to real backend behavior.
