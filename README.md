# MediConnect — Telemedicine & E-Health Records (Testing Capstone)

Full-stack telemedicine application with an integrated **Software Testing Dashboard** (test case management, execution reports, defect tracking). Built for the B.Tech capstone *"Testing of a Telemedicine and E-Health Records Application."*

**Stack:** React + TypeScript + Tailwind · Node.js API (Vercel serverless) · Supabase PostgreSQL + Auth · Stripe test mode · HL7 FHIR R4.

All patient data is synthetic.

## Project layout

```
apps/web       React SPA (patient / doctor / admin / testing portals)
apps/api       Node/Express API — auth, RBAC, audit, EHR, FHIR, payments
packages/schemas  Shared Zod validation schemas (client + server)
supabase/migrations  Versioned SQL schema + RLS policies
scripts/seed.ts Synthetic dataset + starter test suite
.kiro/specs    Requirements, design, and task tracking
```

## Setup

### 1. Supabase project
1. Create a project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run the files in `supabase/migrations/` in order (001 → 007).
3. Copy **Project Settings → API** values into `.env` (copy `.env.example` first).

### 2. Local environment
```powershell
copy .env.example .env
# fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
npm install
npx tsx scripts/seed.ts     # synthetic data + test suite
npm run dev                  # API on :3001, web on :5173
```

### 3. Demo accounts (after seeding)
All passwords: `Test1234`

| Role | Email |
|---|---|
| Admin | admin@mediconnect.test |
| Doctor (approved) | mehta@mediconnect.test |
| Doctor (pending approval) | khan@mediconnect.test |
| Patient | priya.sharma@mediconnect.test |

### 4. Payments
Leave `STRIPE_SECRET_KEY` unset to use the built-in sandbox gateway (fully
functional test flow), or add `sk_test_…` keys for Stripe test mode.

## Security model
- Supabase JWT authentication; roles: patient / doctor / admin.
- Server-side RBAC middleware **plus** Postgres row-level security.
- Consent-gated EHR access (patient grants/revokes per doctor).
- Append-only `audit_logs` (UPDATE/DELETE revoked from all roles).
- Shared Zod schemas validate every request at the API boundary.

## FHIR R4
`GET /api/fhir/Patient/:id`, `/Practitioner/:id`, `/Appointment/:id`,
`/Encounter/:id`, and the consent-checked `GET /api/fhir/Bundle/:patientId`
export. See `apps/api/src/lib/fhir-mapper.ts` for the resource mapping.

## Deploy (Vercel)
1. Push to GitHub, import the repo on Vercel.
2. Add the environment variables from `.env.example` in project settings.
3. Root rewrites (`vercel.json`) send `/api/*` to the API and everything else to the SPA.

# telemedicine

