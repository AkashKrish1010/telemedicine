import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { doctorRegisterSchema } from '@telemed/schemas';
import { api } from '@/lib/api';

export default function RegisterDoctorPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', phone: '', specialization: '',
    licenseNumber: '', yearsExperience: '', consultFee: '500', bio: '',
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
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="card">
          <h1 className="text-2xl">Register as a doctor</h1>
          <p className="text-sm text-slate-500 mt-1">
            Accounts are activated after administrator approval.
          </p>

          <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="fullName">Full name</label>
              <input id="fullName" className="input" value={form.fullName} onChange={set('fullName')} required />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={form.email} onChange={set('email')} required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" className="input" value={form.password} onChange={set('password')} required />
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" className="input" value={form.phone} onChange={set('phone')} required />
            </div>
            <div>
              <label className="label" htmlFor="specialization">Specialization</label>
              <input id="specialization" className="input" value={form.specialization} onChange={set('specialization')} placeholder="e.g. Cardiology" required />
            </div>
            <div>
              <label className="label" htmlFor="license">License number</label>
              <input id="license" className="input" value={form.licenseNumber} onChange={set('licenseNumber')} required />
            </div>
            <div>
              <label className="label" htmlFor="years">Years of experience</label>
              <input id="years" type="number" min={0} className="input" value={form.yearsExperience} onChange={set('yearsExperience')} required />
            </div>
            <div>
              <label className="label" htmlFor="fee">Consultation fee (₹)</label>
              <input id="fee" type="number" min={0} className="input" value={form.consultFee} onChange={set('consultFee')} required />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="bio">Short bio</label>
              <textarea id="bio" className="input" rows={3} value={form.bio} onChange={set('bio')} />
            </div>

            {errors.length > 0 && (
              <ul className="sm:col-span-2 text-sm text-red-600 list-disc list-inside" role="alert">
                {errors.map((err) => <li key={err}>{err}</li>)}
              </ul>
            )}
            {register.isError && (
              <p className="sm:col-span-2 text-sm text-red-600" role="alert">
                {register.error instanceof Error ? register.error.message : 'Registration failed'}
              </p>
            )}

            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary w-full" disabled={register.isPending}>
                {register.isPending ? 'Submitting…' : 'Register for approval'}
              </button>
            </div>
          </form>

          <p className="text-sm text-slate-500 mt-4 text-center">
            Already approved? <Link className="text-primary-700 font-medium" to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
