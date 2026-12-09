# Technical Architecture & Design — Telemedicine & EHR Application

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (React SPA)                      │
│  ┌────────────┐ ┌──────────────┐ ┌───────────────────────────┐  │
│  │ Patient UI │ │  Doctor UI   │ │ Admin / Testing Dashboard │  │
│  └────────────┘ └──────────────┘ └───────────────────────────┘  │
│               Tailwind CSS  ·  React Router v6                   │
│            Tanstack Query  ·  React Hook Form + Zod              │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS REST / WebSocket
┌──────────────────────────▼──────────────────────────────────────┐
│                 Node.js API (Vercel Serverless Functions)        │
│            /api/**  —  Express-style route handlers             │
│   Auth middleware · RBAC guard · Audit log interceptor          │
│   Zod request validation · Supabase-js server client           │
│   FHIR resource mapper · PDF generator (pdfmake) · Stripe SDK  │
└──────────────────────────┬──────────────────────────────────────┘
                           │ Supabase-js (service role)
┌──────────────────────────▼──────────────────────────────────────┐
│                    Supabase (PostgreSQL)                         │
│   Row Level Security on every table · pgcrypto for IDs         │
│   Supabase Auth (JWT) · Supabase Realtime for notifications    │
│   Storage bucket for documents / screenshots                    │
└─────────────────────────────────────────────────────────────────┘
                           │ WebRTC (browser-to-browser)
┌──────────────────────────▼──────────────────────────────────────┐
│          Video Signalling  (custom WebSocket on /api/signal)    │
│          STUN: Google public STUN servers                       │
└─────────────────────────────────────────────────────────────────┘
```

## 2. Technology Choices & Rationale

| Concern | Choice | Reason |
|---|---|---|
| Frontend framework | React 18 + TypeScript | Specified; industry standard |
| Styling | Tailwind CSS 3 + shadcn/ui components | Rapid, professional, accessible |
| Routing | React Router v6 | Standard SPA routing |
| Data fetching | TanStack Query v5 | Caching, loading states, invalidation |
| Forms & validation | React Hook Form + Zod | Shared schemas with backend |
| Backend | Node.js serverless functions via Vercel | Specified; zero-infrastructure |
| ORM / DB client | Supabase-js (service-role) | First-class Supabase integration |
| Auth | Supabase Auth (JWTs) | Built-in email/password + PKCE |
| Database | Supabase Postgres with RLS | Specified; real persistence |
| Video | WebRTC + custom signalling | No third-party cost; capstone suitable |
| Payment | Stripe.js (test mode) | Widely understood test flow |
| PDF | pdfmake | Server-side PDF, no paid SaaS |
| FHIR | fhir.js + hand-crafted mapper | R4 compliance without heavy server |
| Testing (unit) | Vitest + React Testing Library | Same toolchain as Vite |
| Testing (E2E) | Playwright | Official Vercel/React support |
| Linting | ESLint + Prettier | Standard |
| Deployment | Vercel | Specified |

## 3. Database Schema (Supabase / PostgreSQL)

### Core Schemas
```
auth.users          — Supabase-managed JWT users

public.profiles     — extends auth.users (role, display_name, avatar_url, created_at)
public.patients     — patient-specific data (DOB, gender, blood_type)
public.doctors      — doctor profile (specialization, license_no, bio, approval_status, consult_fee)
public.doctor_schedules — available slots (doctor_id, day_of_week, start_time, end_time)

public.appointments — (patient_id, doctor_id, slot_datetime, duration_minutes, status, meeting_id)
public.consents     — (patient_id, doctor_id, granted_at, revoked_at, scope)

public.ehr_records  — append-only (patient_id, doctor_id, record_type ENUM, payload JSONB, fhir_resource JSONB, created_at)
public.conditions   — (patient_id, code, description, clinical_status, onset_date)
public.allergies    — (patient_id, substance, reaction, severity, recorded_at)
public.medications  — (patient_id, drug_name, dosage, frequency, start_date, end_date)
public.lab_results  — (patient_id, test_name, result_value, unit, reference_range, collected_at)
public.vitals       — (patient_id, weight_kg, height_cm, bp_systolic, bp_diastolic, pulse, temp_c, spo2, recorded_at)

public.prescriptions — (appointment_id, doctor_id, patient_id, drugs JSONB, notes, issued_at, pdf_url)

public.invoices     — (appointment_id, patient_id, amount, status ENUM, stripe_payment_intent_id, paid_at)

public.audit_logs   — append-only (user_id, role, action, resource_type, resource_id, ip_addr, metadata JSONB, occurred_at)

public.notifications — (user_id, type, title, body, read, created_at)

-- Testing Dashboard --
testing.test_cases   — (id, suite_id, title, module, priority, type, preconditions, steps JSONB, expected_result, created_by, created_at)
testing.test_suites  — (id, name, description, created_by, created_at)
testing.test_runs    — (id, suite_id, run_by, started_at, completed_at, status)
testing.test_executions — (id, run_id, case_id, status ENUM, actual_result, evidence_url, executed_by, executed_at)
testing.defects      — (id, execution_id, case_id, title, description, severity, priority, status ENUM, assigned_to, screenshots JSONB, created_by, created_at, updated_at)
```

### Row Level Security Policies (examples)
- `profiles`: user can read own row; admin can read all.
- `ehr_records`: patient can read own records; doctor can read where patient has active consent row; admin can read all.
- `audit_logs`: no UPDATE/DELETE for anyone; INSERT via service role only.
- `testing.*`: admin/tester role only.

## 4. API Route Map

```
POST   /api/auth/register          Patient/Doctor register
POST   /api/auth/login             Sign in (Supabase token refresh)
POST   /api/auth/logout

GET    /api/doctors                List/search doctors
GET    /api/doctors/:id            Doctor profile
PUT    /api/doctors/:id/approve    Admin: approve doctor

GET    /api/appointments           List (role-filtered)
POST   /api/appointments           Book appointment
PUT    /api/appointments/:id       Update status
DELETE /api/appointments/:id       Cancel

GET    /api/consents               Patient's consents
POST   /api/consents               Grant consent
DELETE /api/consents/:id           Revoke consent

GET    /api/ehr/:patientId         EHR summary (consent-checked)
POST   /api/ehr/:patientId/vitals
POST   /api/ehr/:patientId/conditions
POST   /api/ehr/:patientId/labs

POST   /api/prescriptions          Issue prescription
GET    /api/prescriptions/:id/pdf  Download PDF

POST   /api/payments/intent        Create Stripe PaymentIntent (test)
POST   /api/payments/webhook       Stripe webhook (verify signature)

GET    /api/fhir/Patient/:id       FHIR R4 Patient resource
GET    /api/fhir/Appointment/:id
GET    /api/fhir/MedicationRequest/:id
GET    /api/fhir/Bundle/:patientId Full patient bundle

WS     /api/signal                 WebRTC signalling (offer/answer/ICE)

GET    /api/admin/audit-logs       Admin: filtered audit log
GET    /api/admin/analytics        Admin: usage stats

GET    /api/testing/cases          Test cases CRUD
POST   /api/testing/cases
PUT    /api/testing/cases/:id
DELETE /api/testing/cases/:id
GET    /api/testing/suites
POST   /api/testing/runs
POST   /api/testing/executions
GET    /api/testing/defects
POST   /api/testing/defects
PUT    /api/testing/defects/:id
GET    /api/testing/reports/summary
```

## 5. Frontend Page/Route Structure

```
/                        → Landing page (marketing, login/register CTA)
/login                   → Unified login form (role redirect)
/register/patient        → Patient registration
/register/doctor         → Doctor registration

/patient/
  dashboard              → Upcoming appointments, notifications
  appointments           → Browse doctors, book, list own appointments
  consultation/:id       → Video call room
  ehr                    → Own health records (read-only)
  prescriptions          → Prescription history + PDF download
  billing                → Invoices + Stripe payment
  consent                → Manage consents per doctor
  profile                → Edit profile

/doctor/
  dashboard              → Today's schedule, stats
  appointments           → Manage appointments
  consultation/:id       → Video call + EHR side panel + prescription writer
  patients               → Patient list (consented)
  patients/:id/ehr       → Consented EHR view
  prescriptions          → Issued prescriptions
  schedule               → Availability management
  profile                → Edit profile

/admin/
  dashboard              → System stats
  users                  → User management (approve doctors, etc.)
  audit-logs             → Full audit log viewer with filters
  analytics              → Charts: appointments, revenue, activity

/testing/
  dashboard              → Overview: total cases, pass rate, open defects
  suites                 → Test suite management
  cases                  → Test case table with CRUD
  runs                   → Test run management
  execute/:runId         → Step-by-step test execution interface
  defects                → Defect tracker
  reports                → Visual reports + export
```

## 6. Security Architecture

- **Authentication**: Supabase JWT; `accessToken` stored in memory + `refreshToken` in `httpOnly` cookie.
- **Authorization**: Every API route checks JWT, extracts role from `profiles` table, then enforces RBAC.
- **RLS**: PostgreSQL Row Level Security as a defence-in-depth layer.
- **Input Validation**: Zod schemas defined in `/packages/schemas` and imported on both client and server.
- **Secrets**: `.env` for local; Vercel environment variables for production. Never in source code.
- **Audit**: A middleware wrapper automatically logs all mutating API calls.
- **HTTPS**: Enforced by Vercel.
- **Stripe**: Webhook signature verified with `stripe.webhooks.constructEvent`.

## 7. FHIR R4 Mapping

| Application Entity | FHIR R4 Resource |
|---|---|
| Patient profile | Patient |
| Doctor profile | Practitioner + PractitionerRole |
| Appointment | Appointment |
| Consultation | Encounter |
| Vitals | Observation (category: vital-signs) |
| Lab result | Observation (category: laboratory) |
| Condition | Condition |
| Allergy | AllergyIntolerance |
| Prescription | MedicationRequest |
| Consent | Consent |
| EHR document | DocumentReference |
| Patient bundle | Bundle (type: collection) |

## 8. Video Consultation Architecture

```
Patient Browser                    Doctor Browser
     │                                   │
     │  offer SDP ──→ /api/signal ──→    │
     │  ←─── answer SDP ────────────     │
     │  ICE candidates ⇄ /api/signal ⇄  │
     └───────── WebRTC PeerConnection ───┘
                (direct P2P media)
```

The signalling server (Vercel serverless + Supabase Realtime as a pub/sub channel) coordinates the handshake. Media never touches the server.

## 9. Project Folder Structure

```
Telemedicine-EHR-Capstone/
├── .kiro/
│   ├── specs/telemedicine-ehr/
│   │   ├── requirements.md         ← this spec
│   │   ├── design.md
│   │   └── tasks.md
│   └── steering/                   ← (optional global rules)
│
├── apps/
│   ├── web/                        ← React + Vite + TypeScript SPA
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── components/         ← Shared UI components (shadcn wrappers)
│   │   │   ├── pages/              ← Route-level page components
│   │   │   │   ├── landing/
│   │   │   │   ├── auth/
│   │   │   │   ├── patient/
│   │   │   │   ├── doctor/
│   │   │   │   ├── admin/
│   │   │   │   └── testing/
│   │   │   ├── features/           ← Feature slices (appointments, ehr, video…)
│   │   │   ├── hooks/              ← Custom React hooks
│   │   │   ├── lib/                ← supabase-browser client, stripe, utils
│   │   │   ├── routes/             ← React Router config + guards
│   │   │   ├── store/              ← Zustand auth/session store
│   │   │   └── main.tsx
│   │   ├── index.html
│   │   ├── tailwind.config.ts
│   │   └── vite.config.ts
│   │
│   └── api/                        ← Node.js Express API (Vercel Serverless)
│       ├── src/
│       │   ├── routes/             ← Route handlers mirroring the API map
│       │   │   ├── auth.ts
│       │   │   ├── doctors.ts
│       │   │   ├── appointments.ts
│       │   │   ├── consents.ts
│       │   │   ├── ehr.ts
│       │   │   ├── prescriptions.ts
│       │   │   ├── payments.ts
│       │   │   ├── fhir.ts
│       │   │   ├── signal.ts
│       │   │   ├── admin.ts
│       │   │   └── testing.ts
│       │   ├── middleware/
│       │   │   ├── auth.ts         ← JWT verification + role extraction
│       │   │   ├── rbac.ts         ← requireRole() factory
│       │   │   └── auditLog.ts     ← Automatic audit writer
│       │   ├── lib/
│       │   │   ├── supabase.ts     ← Service-role Supabase client
│       │   │   ├── stripe.ts       ← Stripe SDK init
│       │   │   ├── fhir-mapper.ts  ← DB → FHIR resource mapper
│       │   │   └── pdf.ts          ← pdfmake prescription builder
│       │   └── index.ts            ← Express app export
│       └── tsconfig.json
│
├── packages/
│   └── schemas/                    ← Shared Zod validation schemas
│       ├── src/
│       │   ├── auth.ts
│       │   ├── appointments.ts
│       │   ├── ehr.ts
│       │   ├── prescriptions.ts
│       │   ├── payments.ts
│       │   └── testing.ts
│       └── package.json
│
├── supabase/
│   ├── migrations/                 ← Versioned SQL migration files
│   │   ├── 001_init_auth_profiles.sql
│   │   ├── 002_patients_doctors.sql
│   │   ├── 003_appointments_consents.sql
│   │   ├── 004_ehr_tables.sql
│   │   ├── 005_prescriptions_invoices.sql
│   │   ├── 006_audit_notifications.sql
│   │   ├── 007_testing_schema.sql
│   │   └── 008_rls_policies.sql
│   ├── seed/
│   │   └── synthetic_patients.sql  ← 10 synthetic patient records
│   └── config.toml
│
├── tests/
│   ├── unit/                       ← Vitest unit tests
│   │   ├── schemas/
│   │   ├── fhir-mapper.test.ts
│   │   └── rbac.test.ts
│   ├── e2e/                        ← Playwright E2E tests
│   │   ├── auth.spec.ts
│   │   ├── appointment.spec.ts
│   │   ├── ehr.spec.ts
│   │   └── testing-dashboard.spec.ts
│   └── playwright.config.ts
│
├── docs/
│   ├── test-plan.md                ← Software Testing capstone test plan
│   └── fhir-mapping.md             ← FHIR resource mapping documentation
│
├── .env.example                    ← All required env vars documented (no values)
├── .gitignore
├── package.json                    ← Monorepo root (pnpm workspaces)
├── pnpm-workspace.yaml
├── turbo.json                      ← Turborepo pipeline
└── vercel.json                     ← Routing: /api → apps/api, / → apps/web
```

## 10. Deployment Architecture (Vercel)

```
vercel.json rewrites:
  /api/**  →  apps/api  (Node.js serverless functions)
  /**      →  apps/web  (Vite SPA, static)

Environment variables on Vercel:
  SUPABASE_URL
  SUPABASE_ANON_KEY          (public)
  SUPABASE_SERVICE_ROLE_KEY  (server-only, never client bundle)
  STRIPE_SECRET_KEY          (test mode sk_test_...)
  STRIPE_WEBHOOK_SECRET
  NEXT_PUBLIC_STRIPE_PK      (publishable, safe to expose)
  JWT_SECRET                 (for custom claim signing if needed)
```
