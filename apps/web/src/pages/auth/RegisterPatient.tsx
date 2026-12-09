import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { patientRegisterSchema } from '@telemed/schemas';
import { api } from '@/lib/api';

export default function RegisterPatientPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '', email: '', password: '', phone: '',
    dateOfBirth: '', gender: 'female', bloodType: 'unknown',
  });
  const [errors, setErrors] = useState<string[]>([]);

  const register = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ message: string }>('/auth/register', payload),
    onSuccess: () => navigate('/login', { state: { registered: true } }),
  });

  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = patientRegisterSchema.safeParse({ ...form, role: 'patient' });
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
          <h1 className="text-2xl">Create your patient account</h1>
          <p className="text-sm text-slate-500 mt-1">All fields are validated both here and on the server.</p>

          <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="fullName">Full name</label>
              <input id="fullName" className="input" value={form.fullName} onChange={set('fullName')} required />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={form.email} onChange={set('email')} required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" className="input" value={form.password} onChange={set('password')} required />
              <p className="text-xs text-slate-400 mt-1">Min 8 chars, 1 letter, 1 number</p>
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" className="input" value={form.phone} onChange={set('phone')} placeholder="+91 98XXXXXX21" required />
            </div>
            <div>
              <label className="label" htmlFor="dob">Date of birth</label>
              <input id="dob" type="date" className="input" value={form.dateOfBirth} onChange={set('dateOfBirth')} required />
            </div>
            <div>
              <label className="label" htmlFor="gender">Gender</label>
              <select id="gender" className="input" value={form.gender} onChange={set('gender')}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="blood">Blood type</label>
              <select id="blood" className="input" value={form.bloodType} onChange={set('bloodType')}>
                {['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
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
                {register.isPending ? 'Creating account…' : 'Create patient account'}
              </button>
            </div>
          </form>

          <p className="text-sm text-slate-500 mt-4 text-center">
            Already registered? <Link className="text-primary-700 font-medium" to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
