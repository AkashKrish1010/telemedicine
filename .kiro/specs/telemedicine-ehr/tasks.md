# Implementation Tasks — Telemedicine & EHR Capstone

> Each phase ends with a verification step. Phase N+1 begins only after Phase N is verified.
> Status: Phases 0–4, 6, 8, and most of 7 & 9 are implemented in code. Live verification
> (running the app against a real Supabase project) is pending — the database layer
> and seed script are ready to run once credentials are configured.

## Phase 0 — Project Scaffolding
- [x] 0.1 Initialise monorepo: npm workspaces, `apps/web`, `apps/api`, `packages/schemas`
- [x] 0.2 Vite + React + TS + Tailwind setup, path aliases
- [x] 0.3 Express API scaffold with health-check route
- [x] 0.4 Migrations authored (`supabase/migrations/001-007`); applying them needs a Supabase project
- [x] 0.5 `.env.example` with all variables documented
- [x] 0.6 Scripts: `dev`, `build`
- **Verified**: `tsc` clean in all 3 packages; `vite build` succeeds; API boots and `/api/health` responds.

## Phase 1 — Database & Auth Core
- [x] 1.1 Migration 001: `profiles` + role enum + audit_logs + notifications
- [x] 1.2 Migration 007: RLS policies
- [x] 1.3 Shared Zod schemas for registration/login
- [x] 1.4 API: register (patient + doctor), login, logout, refresh, reset-request
- [x] 1.5 Login/register pages, auth guard, role-based redirect
- [x] 1.6 Audit writes on auth events (LOGIN, LOGIN_FAILED, LOGOUT, REGISTER)
- **Verified (code-level)**: typecheck passes; live login flow pending Supabase project.

## Phase 2 — Doctor Profiles & Admin Approval
- [x] 2.1 Migrations: `doctors`, `doctor_schedules`, `patients`
- [x] 2.2 Doctor registration flow (specialization, license, fee)
- [x] 2.3 Admin pending-doctor approval UI
- [x] 2.4 Public doctor directory with specialty filter
- [x] 2.5 Admin user-management list

## Phase 3 — Appointments
- [x] 3.1 `appointments` + partial unique index (no double-booking)
- [x] 3.2 Patient booking UI (doctor → slot → reason)
- [x] 3.3 Doctor accept/reject/start/complete actions
- [x] 3.4 Patient cancel
- [ ] 3.5 Realtime notification alerts (table exists; UI pending)

## Phase 4 — Consent Management + EHR
- [x] 4.1 `consents` grant/revoke API and patient UI
- [x] 4.2 EHR tables (migration 004)
- [x] 4.3 EHR read API with consent enforcement (403 + denied audit)
- [x] 4.4 Patient EHR view; doctor consented-patients chart view
- [x] 4.5 Doctor append endpoints (vitals/conditions/allergies/labs/meds/notes)
- [ ] 4.5b Doctor write forms in UI (API ready, forms pending)
- [x] 4.6 Synthetic seed dataset (6 patients, 4 doctors, EHR, `scripts/seed.ts`)

## Phase 5 — Video Consultation
- [ ] 5.1 useWebRTC hook
- [ ] 5.2 /api/signal (offer/answer/ICE relay)
- [ ] 5.3 Consultation room UI (video, mute, camera toggle)
- [ ] 5.4 Room locked to the two linked users
- [ ] 5.5 Call start/end audit events

## Phase 6 — E-Prescription & Payments
- [x] 6.1 Prescriptions table + doctor prescription writer (dynamic drug rows)
- [x] 6.2 pdfmake PDF endpoint; patient download
- [x] 6.3 Invoices; auto-invoice on completion
- [x] 6.4 Payment intent (Stripe test mode OR sandbox gateway — no key required)
- [x] 6.5 Confirm endpoint + signature-verified webhook
- [x] 6.6 Patient billing page

## Phase 7 — RBAC, Audit, Admin Analytics
- [x] 7.1 requireRole on all routes (RBAC + RLS layered)
- [x] 7.2 Audit-log viewer with action/role filters
- [x] 7.3 Analytics: weekly appointments/revenue/logins
- [ ] 7.4 Failed-login rate limiting

## Phase 8 — FHIR R4
- [x] 8.1 fhir-mapper: Patient, Practitioner, Appointment, Encounter, Observation (vitals + labs), Condition, AllergyIntolerance, MedicationRequest, Consent, Bundle
- [x] 8.2 /api/fhir/* endpoints + CapabilityStatement
- [x] 8.3 Consent-checked bundle export
- [ ] 8.4 docs/fhir-mapping.md write-up

## Phase 9 — Software Testing Dashboard
- [x] 9.1 testing.* schema + RLS (admin-only)
- [x] 9.2 Test case CRUD with filters
- [x] 9.3 Suites & runs (run creation pre-populates NOT_RUN executions)
- [x] 9.4 Execution recording API (PASS/FAIL/BLOCKED/SKIPPED + actual result)
- [ ] 9.4b Step-by-step run execution UI (API ready, UI pending)
- [x] 9.5 Defect tracker with lifecycle (NEW→…→CLOSED)
- [x] 9.6 Overview report: pass rate, module coverage, defect density
- [x] 9.7 Starter suite: 30 seeded cases + 1 executed run (24 PASS, 2 FAIL, 1 BLOCKED) + 2 linked defects

## Phase 10 — Automated Tests & Capstone Deliverables
- [ ] 10.1 Vitest: schema validation, FHIR mapper, RBAC logic
- [ ] 10.2 Playwright E2E: auth, booking, EHR access denial, testing dashboard
- [ ] 10.3 docs/test-plan.md
- [ ] 10.4 Execute suites, record evidence
- [ ] 10.5 Final test summary report (generated from dashboard data)

## Phase 11 — Polish & Deployment
- [ ] 11.1 Responsive audit
- [ ] 11.2 Accessibility pass
- [ ] 11.3 Vercel deployment (rewrites already in vercel.json)
- [ ] 11.4 Production smoke test

## Next actions
1. Create the Supabase project, run migrations, set `.env`, run `npx tsx scripts/seed.ts`
2. End-to-end smoke test of registration → booking → consent → prescription → payment
3. Phase 5 (video consultation) and 9.4b (run execution UI)
