import { FormEvent, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Sparkles, Stethoscope, User } from 'lucide-react';
import type { Role } from '@telemed/schemas';
import { useLogin } from '@/lib/useAuthMutations';
import { Logo } from '@/components/layout';

const DEMO_ACCOUNTS = [
  {
    role: 'Patient',
    roleValue: 'patient' as Role,
    name: 'Priya Sharma',
    email: 'priya.sharma@mediconnect.test',
    icon: <User className="w-4 h-4" />,
  },
  {
    role: 'Doctor',
    roleValue: 'doctor' as Role,
    name: 'Dr. Anjali Mehta',
    email: 'mehta@mediconnect.test',
    icon: <Stethoscope className="w-4 h-4" />,
  },
  {
    role: 'Admin & QA',
    roleValue: 'admin' as Role,
    name: 'System Admin',
    email: 'admin@mediconnect.test',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
];

export default function LoginPage() {
  const location = useLocation();
  const state = (location.state as { registered?: boolean; doctor?: boolean } | null) ?? null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('patient');
  const login = useLogin();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({
      email: email.trim() || `${role}@mediconnect.demo`,
      password: password || 'demo',
      role,
    });
  };

  const quickDemo = (demoEmail: string, demoRole: Role) => {
    setEmail(demoEmail);
    setPassword('Test1234');
    setRole(demoRole);
    login.mutate({ email: demoEmail, password: 'Test1234', role: demoRole });
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F6F8F7]">
      {/* Left obsidian showcase */}
      <div className="hidden lg:flex lg:w-[46%] bg-obsidian-950 text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden bg-clinical-grid">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-teal-500/15 blur-[120px] pointer-events-none" />
        <div className="relative z-10">
          <Logo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 text-xs font-mono text-teal-300">
            <Lock className="w-3.5 h-3.5" />
            Instant Preview Access
          </span>
          <h1 className="font-display text-5xl text-white font-normal leading-[1.05]">
            Welcome back to <span className="italic text-teal-300">connected care.</span>
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Enter any credentials and choose your workspace role — or launch a pre-seeded demo
            account below to explore Patient, Doctor, Admin, and QA Testing portals immediately.
          </p>
        </div>

        <div className="relative z-10 pt-6 border-t border-white/10 text-xs text-slate-400 flex items-center justify-between">
          <span>HL7 FHIR R4 Compliant</span>
          <span className="font-mono text-teal-300/80">Mock + Live Ready</span>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16 xl:px-24">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="lg:hidden">
            <Logo />
          </div>

          <div>
            <h2 className="text-3xl font-bold text-slate-900">Sign in</h2>
            <p className="text-sm text-slate-500 mt-1">
              Any email &amp; password will let you right in — pick a role below or use 1-click demo.
            </p>
          </div>

          {state?.registered && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-emerald-900"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-semibold">Account created successfully!</p>
                <p className="text-emerald-700 text-xs mt-0.5">
                  Sign in below to enter your portal.
                </p>
              </div>
            </div>
          )}

          <form className="space-y-4" onSubmit={submit}>
            <div>
              <label className="label">Workspace role</label>
              <div className="grid grid-cols-3 gap-2">
                {(['patient', 'doctor', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize border transition-all ${
                      role === r
                        ? 'bg-obsidian-950 text-white border-obsidian-950 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-primary-300'
                    }`}
                  >
                    {r === 'admin' ? 'Admin / QA' : r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="email">
                Email or username
              </label>
              <input
                id="email"
                type="text"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="any@email.com (optional)"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="any password (optional)"
                autoComplete="current-password"
              />
            </div>

            <button type="submit" className="btn-primary w-full py-3" disabled={login.isPending}>
              {login.isPending ? 'Entering workspace…' : `Sign in to ${role} portal`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* 1-click synthetic demo accounts */}
          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-primary-600" />
              1-Click Synthetic Demo Login
            </p>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={login.isPending}
                  onClick={() => quickDemo(acc.email, acc.roleValue)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-primary-400 hover:bg-primary-50/40 text-left transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-slate-100 group-hover:bg-primary-100 text-slate-600 group-hover:text-primary-700 flex items-center justify-center shrink-0 transition-colors">
                      {acc.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900">
                        {acc.name}{' '}
                        <span className="text-primary-700 font-normal">· {acc.role}</span>
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 truncate">{acc.email}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-primary-700 shrink-0 ml-2">
                    Enter →
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-500 text-center">
            New to MediConnect?{' '}
            <Link className="text-primary-700 font-semibold hover:underline" to="/register/patient">
              Register as patient
            </Link>
            {' · '}
            <Link className="text-primary-700 font-semibold hover:underline" to="/register/doctor">
              as doctor
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
