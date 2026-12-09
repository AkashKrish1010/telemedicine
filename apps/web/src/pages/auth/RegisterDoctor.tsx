import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Stethoscope } from 'lucide-react';
import { Logo } from '@/components/layout';
import { useAuthStore } from '@/store/auth';
import { toast } from '@/store/toast';

export default function RegisterDoctorPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    licenseNumber: '',
    yearsExperience: '5',
    consultFee: '500',
    bio: '',
  });

  const register = useMutation({
    mutationFn: async () => {
      const fullName = form.fullName.trim() || 'Dr. Guest Clinician';
      const email = form.email.trim() || `doctor.${Date.now()}@mediconnect.demo`;

      try {
        await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'doctor',
            fullName,
            email,
            password: form.password || 'Demo1234',
            phone: form.phone || '+91 9000000010',
            specialization: form.specialization || 'General Medicine',
            licenseNumber: form.licenseNumber || 'MCI-DEMO-1001',
            yearsExperience: Number(form.yearsExperience || 5),
            consultFee: Number(form.consultFee || 500),
            bio: form.bio || '',
          }),
        });
      } catch {
        // Ignore if backend is disconnected
      }

      return {
        id: 'dd000000-0000-0000-0000-000000000001',
        email,
        role: 'doctor' as const,
        fullName,
      };
    },
    onSuccess: (user) => {
      setSession(user, `mock_access_${Date.now()}`, `mock_refresh_${Date.now()}`);
      toast.success(`Welcome, ${user.fullName}!`, 'Doctor workspace unlocked.');
      navigate('/doctor');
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
        <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-teal-500/15 blur-[120px] pointer-events-none" />
        <div className="relative z-10">
          <Logo dark />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/25 text-xs font-mono text-teal-300">
            <Stethoscope className="w-3.5 h-3.5" />
            Instant Clinician Onboarding
          </span>
          <h1 className="font-display text-5xl text-white font-normal leading-[1.05]">
            Modern practice, <span className="italic text-teal-300">built for clinicians.</span>
          </h1>
          <ul className="space-y-3 text-sm text-slate-300">
            {[
              'Structured EHR charting for vitals, labs & conditions',
              'Encrypted 1:1 teleconsultation video rooms',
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
          Mock Signup Enabled · Any values enter immediately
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
              Enter any values (or leave defaults) — you will enter the Doctor Workspace immediately.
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
              />
            </div>
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="text"
                className="input"
                value={form.email}
                onChange={set('email')}
                placeholder="doctor@example.com"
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
                placeholder="+91 98XXXXXX21"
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

            <div className="sm:col-span-2 pt-2">
              <button type="submit" className="btn-primary w-full py-3" disabled={register.isPending}>
                {register.isPending ? 'Entering Doctor Workspace…' : 'Create & Enter Doctor Workspace'}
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
