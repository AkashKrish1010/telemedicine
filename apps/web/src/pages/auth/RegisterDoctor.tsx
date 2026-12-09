import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Stethoscope } from 'lucide-react';
import { doctorRegisterSchema } from '@telemed/schemas';
import { api } from '@/lib/api';
import { Logo } from '@/components/layout';

export default function RegisterDoctorPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    licenseNumber: '',
    yearsExperience: '',
    consultFee: '500',
    bio: '',
  });
  const [errors, setErrors] = useState<string[]>([]);

  const register = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ message: string }>('/auth/register', payload),
    onSuccess: () => navigate('/login', { state: { registered: true, doctor: true } }),
  });

  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = doctorRegisterSchema.safeParse({ ...form, role: 'doctor' });
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => `${i.path.join('.') || 'form'}: ${i.message}`));
      return;
    }
    setErrors([]);
    register.mutate(parsed.data);
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-[#F6F8F7]">
      <div className="hidden lg:flex lg:w-[42%] bg-obsidian-950 text-white p-12 xl:p-16 flex-col justify-between relative overflow-hidden bg-clinical-grid">
        <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-teal-500/15 blur-[120px] pointer-events-none" />
        <div className="relative z-10">
          <Logo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 text-xs font-mono text-teal-300">
            <Stethoscope className="w-3.5 h-3.5" />
            Practitioner Credentialing
          </span>
          <h1 className="font-display text-5xl text-white font-normal leading-[1.05]">
            Modern practice, <span className="italic text-teal-300">built for clinicians.</span>
          </h1>
          <ul className="space-y-3 text-sm text-slate-300">
            {[
              'Accounts activate after administrator license approval',
              'Structured EHR charting for vitals, labs & conditions',
              'One-click A4 PDF prescription generation',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 text-xs text-slate-500 font-mono">
          RBAC Enforced · Pending Verification Flow
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center px-5 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-xl mx-auto space-y-6">
          <div className="lg:hidden">
            <Logo />
          </div>

          <div>
            <h2 className="text-3xl font-bold text-slate-900">Register as a doctor</h2>
            <p className="text-sm text-slate-500 mt-1">
              Practitioner accounts require administrator approval before first sign-in.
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
                placeholder="e.g. Priya Deshmukh"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="input"
                value={form.email}
                onChange={set('email')}
                required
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
                placeholder="Min 8 chars, 1 letter, 1 number"
                required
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
                placeholder="+91 98XXXXXX21"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="specialization">
                Specialization
              </label>
              <input
                id="specialization"
                className="input"
                value={form.specialization}
                onChange={set('specialization')}
                placeholder="e.g. Cardiology"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="license">
                License number
              </label>
              <input
                id="license"
                className="input"
                value={form.licenseNumber}
                onChange={set('licenseNumber')}
                placeholder="e.g. MCI-CARD-9901"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="years">
                Years of experience
              </label>
              <input
                id="years"
                type="number"
                min={0}
                className="input"
                value={form.yearsExperience}
                onChange={set('yearsExperience')}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="fee">
                Consultation fee (₹)
              </label>
              <input
                id="fee"
                type="number"
                min={0}
                className="input"
                value={form.consultFee}
                onChange={set('consultFee')}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bio">
                Clinical bio
              </label>
              <textarea
                id="bio"
                className="input"
                rows={3}
                value={form.bio}
                onChange={set('bio')}
                placeholder="Summarize your clinical focus and experience…"
              />
            </div>

            {errors.length > 0 && (
              <ul
                className="sm:col-span-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 list-disc list-inside space-y-1"
                role="alert"
              >
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
            {register.isError && (
              <p
                className="sm:col-span-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700"
                role="alert"
              >
                {register.error instanceof Error ? register.error.message : 'Registration failed'}
              </p>
            )}

            <div className="sm:col-span-2 pt-2">
              <button type="submit" className="btn-primary w-full py-3" disabled={register.isPending}>
                {register.isPending ? 'Submitting…' : 'Register for approval'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <p className="text-sm text-slate-500 text-center">
            Already approved?{' '}
            <Link className="text-primary-700 font-semibold hover:underline" to="/login">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
