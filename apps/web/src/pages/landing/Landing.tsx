import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Code2,
  CreditCard,
  FileText,
  FlaskConical,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Video,
} from 'lucide-react';
import { Logo } from '@/components/layout';
import { useAuthStore } from '@/store/auth';

const HERO_TABS = [
  {
    id: 'vitals',
    label: 'Vitals & ECG',
    code: 'LOINC 8480-6',
  },
  {
    id: 'consent',
    label: 'Consent Gate',
    code: 'FHIR Consent',
  },
  {
    id: 'fhir',
    label: 'FHIR R4 Bundle',
    code: 'application/fhir+json',
  },
] as const;

export default function Landing() {
  const user = useAuthStore((s) => s.user);
  const [heroTab, setHeroTab] = useState<(typeof HERO_TABS)[number]['id']>('vitals');

  const dashboardPath = user ? `/${user.role}` : '/login';

  return (
    <div className="min-h-screen w-full bg-obsidian-950 text-white flex flex-col overflow-x-hidden">
      {/* Full-width floating glassmorphic header */}
      <header className="sticky top-0 z-40 w-full bg-obsidian-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="w-full px-5 sm:px-8 lg:px-14 h-16 flex items-center justify-between gap-4">
          <Logo dark />

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#capabilities" className="hover:text-teal-300 transition-colors">
              Capabilities
            </a>
            <a href="#architecture" className="hover:text-teal-300 transition-colors">
              Architecture
            </a>
            <a href="#portals" className="hover:text-teal-300 transition-colors">
              Role Portals
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 text-sm font-semibold transition-all"
              >
                Open {user.role} portal
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/register/patient"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 text-sm font-semibold shadow-lg shadow-teal-500/20 transition-all"
                >
                  Get started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Full-viewport Hero */}
      <section className="relative w-full min-h-[calc(100vh-4rem)] flex items-center bg-obsidian-950 bg-clinical-grid overflow-hidden">
        {/* Volumetric ambient glow */}
        <div className="absolute -top-32 -left-24 w-[34rem] h-[34rem] rounded-full bg-teal-500/15 blur-[120px] pointer-events-none animate-pulse-slow" />
        <div className="absolute -bottom-40 right-0 w-[38rem] h-[38rem] rounded-full bg-emerald-500/10 blur-[140px] pointer-events-none" />

        <div className="relative z-10 w-full px-5 sm:px-8 lg:px-14 py-14 lg:py-20 grid lg:grid-cols-12 gap-12 items-center">
          {/* Left editorial headline */}
          <div className="lg:col-span-7 space-y-7 animate-fade-up">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-400/25 text-xs font-mono uppercase tracking-widest text-teal-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              HL7 FHIR R4 · Consent-Gated Telehealth
            </div>

            <h1 className="font-display text-5xl sm:text-6xl xl:text-[5.25rem] leading-[0.98] tracking-tight text-white font-normal">
              Precision healthcare,{' '}
              <span className="italic text-teal-300">wherever care happens.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              MediConnect unifies encrypted 1:1 video consultations, longitudinal electronic health
              records, cryptographic consent governance, PDF e-prescriptions, and an integrated QA
              verification studio — engineered on interoperable HL7 FHIR R4 standards.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/register/patient"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 font-semibold text-sm sm:text-base shadow-xl shadow-teal-500/20 transition-all"
              >
                I&apos;m a patient
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register/doctor"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white font-semibold text-sm sm:text-base transition-all"
              >
                <Stethoscope className="w-4 h-4 text-teal-300" />
                I&apos;m a doctor
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-teal-300 hover:text-teal-200 font-semibold text-sm transition-colors"
              >
                Launch live demo →
              </Link>
            </div>

            <div className="pt-6 grid grid-cols-3 gap-4 border-t border-white/10 max-w-xl">
              <div>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-white">FHIR R4</p>
                <p className="text-xs text-slate-400 mt-0.5">9 mapped resource types</p>
              </div>
              <div>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-white">100%</p>
                <p className="text-xs text-slate-400 mt-0.5">Consent-gated EHR reads</p>
              </div>
              <div>
                <p className="font-mono text-xl sm:text-2xl font-semibold text-white">4 Portals</p>
                <p className="text-xs text-slate-400 mt-0.5">Patient · Doctor · Admin · QA</p>
              </div>
            </div>
          </div>

          {/* Right interactive Clinical Command preview */}
          <div className="lg:col-span-5 animate-fade-up" style={{ animationDelay: '120ms' }}>
            <div className="rounded-3xl bg-obsidian-900/90 border border-teal-400/20 shadow-[0_24px_80px_-20px_rgba(20,184,166,0.28)] overflow-hidden backdrop-blur-xl">
              {/* Mockup header + interactive switcher */}
              <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-black/25">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-teal-400" />
                  <span className="text-xs font-mono text-slate-300">clinical-telemetry.live</span>
                </div>
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
                  {HERO_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHeroTab(t.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                        heroTab === t.id
                          ? 'bg-teal-400 text-obsidian-950 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-6 space-y-5">
                {heroTab === 'vitals' && (
                  <div className="space-y-5 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-mono uppercase tracking-widest text-teal-400">
                          Patient Telemetry · Priya Sharma
                        </p>
                        <p className="text-lg font-semibold text-white mt-0.5">
                          Cardiology Consult #AA-001
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
                        NORMAL SINUS
                      </span>
                    </div>

                    {/* Animated ECG line */}
                    <div className="rounded-2xl bg-obsidian-950 border border-white/10 p-4">
                      <svg className="w-full h-16 text-teal-400" viewBox="0 0 360 56" fill="none">
                        <path
                          d="M0 28 H60 L72 10 L84 46 L96 14 L108 36 L118 28 H180 L192 8 L204 48 L216 14 L228 36 L238 28 H300 L312 12 L324 44 L336 28 H360"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeDasharray="500"
                          className="animate-ecg"
                        />
                      </svg>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                        <p className="text-[11px] font-mono text-slate-400">BP (mmHg)</p>
                        <p className="text-xl font-bold font-mono text-white mt-1 tabular-nums">
                          128/84
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                        <p className="text-[11px] font-mono text-slate-400">PULSE</p>
                        <p className="text-xl font-bold font-mono text-teal-300 mt-1 tabular-nums">
                          76 <span className="text-xs font-normal text-slate-400">bpm</span>
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                        <p className="text-[11px] font-mono text-slate-400">SpO₂</p>
                        <p className="text-xl font-bold font-mono text-emerald-300 mt-1 tabular-nums">
                          98%
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === 'consent' && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-mono uppercase tracking-widest text-teal-400">
                        Zero-Trust Access Policy
                      </p>
                      <span className="text-xs font-mono text-slate-400">Revocable anytime</span>
                    </div>
                    {[
                      {
                        doc: 'Dr. Anjali Mehta · Cardiology',
                        scope: 'Full EHR Access',
                        active: true,
                      },
                      {
                        doc: 'Dr. Vikram Rao · General Med',
                        scope: 'Full EHR Access',
                        active: true,
                      },
                      {
                        doc: 'Dr. Lakshmi Iyer · Dermatology',
                        scope: 'No active consent',
                        active: false,
                      },
                    ].map((row) => (
                      <div
                        key={row.doc}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10"
                      >
                        <div>
                          <p className="text-sm font-medium text-white">{row.doc}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{row.scope}</p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${
                            row.active
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                              : 'bg-rose-500/15 text-rose-300 border border-rose-400/30'
                          }`}
                        >
                          {row.active ? 'PERMIT' : '403 DENY'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {heroTab === 'fhir' && (
                  <div className="animate-fade-in">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono text-teal-300">GET /api/fhir/Bundle/:id</span>
                      <span className="text-[11px] font-mono text-emerald-300">200 OK</span>
                    </div>
                    <pre className="rounded-2xl bg-obsidian-950 border border-white/10 p-4 text-xs font-mono text-teal-100/90 overflow-x-auto leading-relaxed">
{`{
  "resourceType": "Bundle",
  "type": "collection",
  "fhirVersion": "4.0.1",
  "entry": [
    { "resource": { "resourceType": "Patient", "gender": "female" } },
    { "resource": { "resourceType": "Observation", "code": "8480-6" } },
    { "resource": { "resourceType": "MedicationRequest", "status": "active" } },
    { "resource": { "resourceType": "Consent", "status": "active" } }
  ]
}`}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width Architectural Ticker */}
      <div className="w-full border-y border-white/10 bg-obsidian-900 py-3.5 overflow-hidden">
        <div className="flex w-max animate-marquee gap-12 text-xs font-mono uppercase tracking-[0.22em] text-teal-300/80 whitespace-nowrap">
          {[
            'HL7 FHIR R4 INTEROPERABILITY',
            'CONSENT-GATED EHR ACCESS',
            'ROLE-VERIFIED TELECONSULTATION',
            'PDF E-PRESCRIPTION ENGINE',
            'APPEND-ONLY SECURITY AUDIT LOGS',
            'SANDBOXED PAYMENT GATEWAY',
            'INTEGRATED QA TEST & DEFECT STUDIO',
            'HL7 FHIR R4 INTEROPERABILITY',
            'CONSENT-GATED EHR ACCESS',
            'ROLE-VERIFIED TELECONSULTATION',
            'PDF E-PRESCRIPTION ENGINE',
          ].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-4">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Capabilities Bento Grid — Full-width light editorial canvas */}
      <section id="capabilities" className="w-full bg-[#F6F8F7] text-slate-900 py-24 px-5 sm:px-8 lg:px-14 bg-light-grid">
        <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-primary-700 font-semibold">
              Platform Capabilities
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-slate-900 mt-2 font-normal">
              Every clinical workflow, <span className="italic text-primary-700">architecturally unified.</span>
            </h2>
          </div>
          <p className="text-slate-600 max-w-xl text-sm sm:text-base">
            Designed from schema to pixel with Zod-validated contracts, strict RBAC guards, and
            live database-driven analytics across every user role.
          </p>
        </div>

        <div className="w-full grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[
            {
              icon: <CalendarCheck className="w-5 h-5 text-primary-700" />,
              tag: 'SCHEDULING',
              title: 'Conflict-Free Slot Booking',
              desc: 'Browse administrator-approved doctors by specialization, inspect live booked slots, and reserve 30-minute consultations with double-booking prevention.',
            },
            {
              icon: <Video className="w-5 h-5 text-primary-700" />,
              tag: 'TELECONSULT',
              title: 'Encrypted Video Consultations',
              desc: 'Launch role-verified consultation rooms directly inside your portal with live WebRTC preview, call timer, and one-click completion.',
            },
            {
              icon: <Code2 className="w-5 h-5 text-primary-700" />,
              tag: 'HL7 FHIR R4',
              title: 'Interoperable Health Records',
              desc: 'Track vitals, ICD-10 conditions, allergies, lab panels, medications, and clinical notes — exportable anytime as a standard FHIR R4 Bundle.',
            },
            {
              icon: <Lock className="w-5 h-5 text-primary-700" />,
              tag: 'PRIVACY',
              title: 'Granular Consent Control',
              desc: 'Patients explicitly grant or revoke EHR access per doctor. Revoking consent immediately enforces 403 Forbidden across all API & FHIR endpoints.',
            },
            {
              icon: <FileText className="w-5 h-5 text-primary-700" />,
              tag: 'E-PRESCRIPTIONS',
              title: 'Digital Rx & A4 PDF Engine',
              desc: 'Doctors issue structured multi-drug prescriptions after consultations; patients download formatted, signed-reference PDFs in one click.',
            },
            {
              icon: <CreditCard className="w-5 h-5 text-primary-700" />,
              tag: 'BILLING & QA',
              title: 'Test Payments & QA Studio',
              desc: 'Automated invoice creation on visit completion with sandbox payment confirmation, paired with an admin QA test-case runner and defect tracker.',
            },
          ].map((c) => (
            <div
              key={c.title}
              className="group bg-white rounded-3xl border border-slate-200/80 p-7 shadow-sm hover:shadow-xl hover:shadow-teal-900/5 hover:border-primary-300 transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="h-11 w-11 rounded-2xl bg-primary-50 border border-primary-100 flex items-center justify-center group-hover:scale-105 transition-transform">
                    {c.icon}
                  </div>
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.2em] text-slate-400">
                    {c.tag}
                  </span>
                </div>
                <h3 className="text-xl font-semibold text-slate-900">{c.title}</h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{c.desc}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center text-xs font-semibold text-primary-700">
                Verified end-to-end
                <CheckCircle2 className="w-3.5 h-3.5 ml-1.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture / Pipeline section */}
      <section id="architecture" className="w-full bg-white border-y border-slate-200 py-20 px-5 sm:px-8 lg:px-14">
        <div className="w-full grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-primary-700 font-semibold">
              Clinical Data Flow
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-slate-900 font-normal leading-tight">
              From booking to <span className="italic text-primary-700">FHIR R4 bundle</span> in four verified stages.
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              Every state transition — appointment acceptance, EHR charting, prescription signing,
              and invoice settlement — writes an immutable entry to the security audit log.
            </p>
          </div>
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
            {[
              { step: '01', title: 'Approve & Schedule', desc: 'Admins credential doctors; patients reserve verified 30-minute consultation slots.' },
              { step: '02', title: 'Consent & Chart', desc: 'Patients grant scoped EHR access; doctors record vitals, labs, conditions, and notes.' },
              { step: '03', title: 'Consult & Prescribe', desc: 'Video session completes; multi-drug e-prescription and A4 PDF are generated.' },
              { step: '04', title: 'Settle & Export', desc: 'Auto-generated invoice settles in test mode; full clinical bundle exports in FHIR R4.' },
            ].map((s) => (
              <div key={s.step} className="rounded-2xl bg-[#F6F8F7] border border-slate-200/80 p-5">
                <span className="font-mono text-xs font-bold text-primary-700">{s.step}</span>
                <h3 className="text-base font-semibold text-slate-900 mt-2">{s.title}</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Portals Showcase */}
      <section id="portals" className="w-full bg-obsidian-950 text-white py-24 px-5 sm:px-8 lg:px-14 bg-clinical-grid">
        <div className="w-full flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-teal-400">
              Dedicated Workspaces
            </p>
            <h2 className="font-display text-4xl sm:text-5xl text-white font-normal mt-2">
              Four specialized portals, <span className="italic text-teal-300">one unified platform.</span>
            </h2>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 text-sm font-semibold transition-all self-start"
          >
            Sign in with 1-click demo
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="w-full grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              icon: <UserCheck className="w-5 h-5 text-teal-300" />,
              role: 'Patient Portal',
              path: '/register/patient',
              cta: 'Create patient account',
              items: ['Book & cancel appointments', 'Inspect full EHR & FHIR export', 'Download PDF prescriptions', 'Grant & revoke doctor consent'],
            },
            {
              icon: <Stethoscope className="w-5 h-5 text-teal-300" />,
              role: 'Doctor Workspace',
              path: '/register/doctor',
              cta: 'Apply as a doctor',
              items: ['Accept or reject bookings', 'Run encrypted video visits', 'Chart vitals, labs & notes', 'Issue digital prescriptions'],
            },
            {
              icon: <ShieldCheck className="w-5 h-5 text-teal-300" />,
              role: 'Admin Governance',
              path: '/login',
              cta: 'Sign in as admin',
              items: ['Approve doctor credentials', 'Monitor live revenue & metrics', 'Inspect filterable audit logs', 'Oversee user registry'],
            },
            {
              icon: <FlaskConical className="w-5 h-5 text-teal-300" />,
              role: 'QA Testing Studio',
              path: '/login',
              cta: 'Open QA studio',
              items: ['Manage test cases & suites', 'Execute interactive test runs', 'Track defect lifecycle states', 'Live pass rate & density'],
            },
          ].map((p) => (
            <div
              key={p.role}
              className="rounded-3xl bg-obsidian-900/85 border border-white/10 p-6 flex flex-col justify-between hover:border-teal-400/40 transition-colors"
            >
              <div>
                <div className="h-10 w-10 rounded-xl bg-teal-500/15 border border-teal-400/25 flex items-center justify-center mb-5">
                  {p.icon}
                </div>
                <h3 className="text-lg font-semibold text-white">{p.role}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                  {p.items.map((it) => (
                    <li key={it} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to={p.path}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-300 hover:text-teal-200"
              >
                {p.cta}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Full-width footer */}
      <footer className="w-full bg-obsidian-950 border-t border-white/10 py-8 px-5 sm:px-8 lg:px-14 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <Logo dark />
          <span className="hidden sm:inline text-slate-600">|</span>
          <span>B.Tech Software Testing Capstone</span>
        </div>
        <p className="font-mono text-[11px] text-slate-500">
          All patient &amp; clinical records on this platform are synthetic demo data.
        </p>
      </footer>
    </div>
  );
}
