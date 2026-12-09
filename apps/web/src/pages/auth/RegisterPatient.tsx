import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/layout';
import { useAuthStore } from '@/store/auth';
import { toast } from '@/store/toast';

export default function RegisterPatientPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    dateOfBirth: '',
    gender: 'female',
    bloodType: 'B+',
  });

  const register = useMutation({
    mutationFn: async () => {
      const fullName = form.fullName.trim() || 'Guest Patient';
      const email = form.email.trim() || `patient.${Date.now()}@mediconnect.demo`;

      // Try real backend silently if connected; fall back immediately to mock session
      try {
        await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'patient',
            fullName,
            email,
            password: form.password || 'Demo1234',
            phone: form.phone || '+91 9800000010',
            dateOfBirth: form.dateOfBirth || '1995-01-01',
            gender: form.gender,
            bloodType: form.bloodType,
          }),
        });
      } catch {
        // Ignore if backend is disconnected
      }

      return {
        id: 'pp000000-0000-0000-0000-000000000001',
        email,
        role: 'patient' as const,
        fullName,
      };
    },
    onSuccess: (user) => {
      setSession(user, `mock_access_${Date.now()}`, `mock_refresh_${Date.now()}`);
      toast.success(`Welcome, ${user.fullName}!`, 'Patient portal unlocked.');
      navigate('/patient');
    },
  });

  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    register.mutate();
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F6F8F7]">
      <div className="hidden lg:flex lg:w-[42%] bg-obsidian-950 text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden bg-clinical-grid">
        <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-teal-500/15 blur-[120px] pointer-events-none" />
        <div className="relative z-10">
          <Logo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 text-xs font-mono text-teal-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            Instant Patient Onboarding
          </span>
          <h1 className="font-display text-5xl text-white font-normal leading-[1.05]">
            Your health record, <span className="italic text-teal-300">under your control.</span>
          </h1>
          <ul className="space-y-3 text-sm text-slate-300">
            {[
              'Book slots with verified specialists',
              'Grant or revoke doctor access anytime',
              'Export your complete HL7 FHIR R4 bundle',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-slate-500 font-mono">
          Mock Signup Enabled · Any values enter immediately
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-xl mx-auto space-y-6">
          <div className="lg:hidden">
            <Logo />
          </div>

          <div>
            <h2 className="text-3xl font-bold text-slate-900">Create patient account</h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter any values (or leave defaults) — you will be signed straight into the Patient Portal.
            </p>
          </div>

          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="fullName">
                Full name
              </label>
              <input
                id="fullName"
                className="input"
                value={form.fullName}
                onChange={set('fullName')}
                placeholder="e.g. Ananya Rao"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="text"
                className="input"
                value={form.email}
                onChange={set('email')}
                placeholder="ananya@example.com"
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
                value={form.password}
                onChange={set('password')}
                placeholder="Any password"
              />
            </div>
            <div>
              <label className="label" htmlFor="phone">
                Phone
              </label>
              <input
                id="phone"
                className="input"
                value={form.phone}
                onChange={set('phone')}
                placeholder="+91 9876543210"
              />
            </div>
            <div>
              <label className="label" htmlFor="dob">
                Date of birth
              </label>
              <input
                id="dob"
                type="date"
                className="input"
                value={form.dateOfBirth}
                onChange={set('dateOfBirth')}
              />
            </div>
            <div>
              <label className="label" htmlFor="gender">
                Gender
              </label>
              <select id="gender" className="input" value={form.gender} onChange={set('gender')}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="blood">
                Blood type
              </label>
              <select id="blood" className="input" value={form.bloodType} onChange={set('bloodType')}>
                {['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 pt-2">
              <button type="submit" className="btn-primary w-full py-3" disabled={register.isPending}>
                {register.isPending ? 'Entering Patient Portal…' : 'Create & Enter Patient Portal'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <p className="text-sm text-slate-500 text-center">
            Already registered?{' '}
            <Link className="text-primary-700 font-semibold hover:underline" to="/login">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
