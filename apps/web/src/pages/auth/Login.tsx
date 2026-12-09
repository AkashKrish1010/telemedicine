import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLogin } from '@/lib/useAuthMutations';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useLogin();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md">
        <div className="card">
          <h1 className="text-2xl">Welcome back</h1>
          <p className="text-sm text-slate-500 mt-1">Log in to your MediConnect account</p>

          <form className="mt-6 space-y-4" onSubmit={submit}>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            {login.isError && (
              <p className="text-sm text-red-600" role="alert">
                {login.error instanceof Error ? login.error.message : 'Login failed'}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={login.isPending}>
              {login.isPending ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="text-sm text-slate-500 mt-4 text-center">
            New here?{' '}
            <Link className="text-primary-700 font-medium" to="/register/patient">Register as patient</Link>
            {' · '}
            <Link className="text-primary-700 font-medium" to="/register/doctor">as doctor</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
