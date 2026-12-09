import { ReactNode, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { useLogout } from '@/lib/useAuthMutations';
import { initials } from '@/lib/format';

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 group">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-600 text-obsidian-950 font-bold shadow-lg shadow-teal-500/20 group-hover:scale-105 transition-transform">
        <Activity className="w-5 h-5 stroke-[2.25]" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-lg font-bold tracking-tight ${
            dark ? 'text-white' : 'text-slate-900'
          }`}
        >
          Medi<span className="text-teal-500">Connect</span>
        </span>
        <span
          className={`text-[10px] font-mono uppercase tracking-[0.2em] mt-0.5 ${
            dark ? 'text-teal-300/75' : 'text-slate-400'
          }`}
        >
          FHIR R4 · EHR
        </span>
      </span>
    </Link>
  );
}

export type NavItem = {
  to: string;
  label: string;
  icon?: ReactNode;
  end?: boolean;
};

export function AppLayout({
  nav,
  title,
  subtitle,
  children,
}: {
  nav: NavItem[];
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isTestingRoute = location.pathname.startsWith('/testing');

  const railContent = (
    <div className="flex flex-col h-full bg-obsidian-950 text-slate-200 border-r border-white/10">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <Logo dark />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2">
        <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-widest text-teal-400">
              Active Workspace
            </p>
            <p className="text-sm font-semibold text-white mt-0.5">{title}</p>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end ?? (item.to === '/patient' || item.to === '/doctor' || item.to === '/admin' || item.to === '/testing')}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-teal-500/20 to-teal-500/5 text-white border border-teal-400/30 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? 'text-teal-400' : 'text-slate-500 group-hover:text-teal-300'}>
                  {item.icon}
                </span>
                <span className="flex-1 truncate">{item.label}</span>
                {isActive && <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />}
              </>
            )}
          </NavLink>
        ))}

        {user?.role === 'admin' && (
          <div className="pt-5 mt-4 border-t border-white/10">
            <p className="px-3 text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-2">
              Switch Studio
            </p>
            <Link
              to={isTestingRoute ? '/admin' : '/testing'}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-teal-500/15 text-teal-300 border border-white/10 hover:border-teal-400/30 transition-all"
            >
              <span>{isTestingRoute ? 'Administration Portal' : 'QA Testing Studio'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom user profile card */}
      <div className="p-4 border-t border-white/10 bg-black/20 shrink-0 space-y-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-400/30 to-emerald-600/30 border border-teal-400/30 flex items-center justify-center text-xs font-bold text-teal-200 shrink-0">
            {initials(user?.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-[11px] font-mono uppercase tracking-wider text-teal-400">
              {user?.role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          {logout.isPending ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full flex bg-[#F6F8F7] text-slate-800">
      {/* Desktop fixed rail */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {railContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-obsidian-950/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{railContent}</div>
        </div>
      )}

      {/* Full-width main column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen w-full">
        <header className="sticky top-0 z-30 h-16 w-full bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 truncate">{title}</h2>
              {subtitle && (
                <p className="text-xs text-slate-500 hidden sm:block truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              HL7 FHIR R4 · RBAC Active
            </span>
            <Link
              to="/"
              className="btn-secondary text-xs py-1.5 px-3 hidden sm:inline-flex"
            >
              Public Site
            </Link>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-8 lg:px-10 py-7 bg-light-grid">
          <div className="w-full animate-fade-in">{children ?? <Outlet />}</div>
        </main>
      </div>
    </div>
  );
}
