import { ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { useLogout } from '@/lib/useAuthMutations';

export function Logo() {
  return (
    <Link to="/" className="text-xl font-bold text-primary-700 flex items-center gap-2">
      <span className="bg-primary-600 text-white rounded-lg px-2 py-1">M</span>
      MediConnect
    </Link>
  );
}

type NavItem = { to: string; label: string };

export function AppLayout({
  nav,
  title,
  children,
}: {
  nav: NavItem[];
  title: string;
  children?: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const navigate = useNavigate();

  const homeByRole: Record<string, string> = {
    patient: '/patient',
    doctor: '/doctor',
    admin: '/admin',
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <Logo />
            <span className="text-sm text-slate-400 hidden sm:inline">{title}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 hidden sm:inline">
              {user?.fullName} · <span className="capitalize">{user?.role}</span>
            </span>
            <button className="btn-secondary" onClick={() => navigate(homeByRole[user?.role ?? 'patient'] ?? '/')}>
              Dashboard
            </button>
            <button className="btn-secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
              Log out
            </button>
          </div>
        </div>
        <nav className="bg-slate-50 border-t border-slate-100">
          <div className="mx-auto max-w-7xl px-4 py-1 flex gap-1 overflow-x-auto">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200 hover:text-slate-800'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children ?? <Outlet />}</main>
    </div>
  );
}
