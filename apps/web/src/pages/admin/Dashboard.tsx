import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  DollarSign,
  FlaskConical,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '@/lib/api';

type Overview = {
  counts: { patients: number; doctors: number; pendingDoctors: number; appointments: number };
  appointmentsByStatus: Record<string, number>;
  revenue: number;
  openDefects: number;
};

type Analytics = { weekly: { week: string; appointments: number; revenue: number; logins: number }[] };

export default function AdminDashboard() {
  const overviewQ = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => api.get<Overview>('/admin/overview'),
  });
  const analyticsQ = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => api.get<Analytics>('/admin/analytics'),
  });

  const o = overviewQ.data;
  const totalStatusAppts = Object.values(o?.appointmentsByStatus ?? {}).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-7 w-full">
      <div className="rounded-3xl bg-obsidian-950 text-white p-7 sm:p-9 relative overflow-hidden bg-clinical-grid">
        <div className="absolute -right-24 -top-24 w-80 h-80 bg-teal-500/20 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-teal-300">
              Platform Governance
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-white font-normal mt-1.5">
              System Overview
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Live operational telemetry computed directly from database records, audit logs, and
              billing settlements.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/admin/doctors"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 font-semibold text-sm transition-all"
            >
              <UserCheck className="w-4 h-4" />
              Approvals ({o?.counts.pendingDoctors ?? 0})
            </Link>
            <Link
              to="/testing"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition-all"
            >
              <FlaskConical className="w-4 h-4 text-teal-300" />
              Open QA Studio
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Patients</span>
            <Users className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
            {o?.counts.patients ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Approved Doctors</span>
            <Stethoscope className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
            {o?.counts.doctors ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Pending Doctors</span>
            <UserCheck className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold font-mono text-amber-600 mt-2 tabular-nums">
            {o?.counts.pendingDoctors ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Appointments</span>
            <Calendar className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
            {o?.counts.appointments ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Revenue</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-emerald-700 mt-2 tabular-nums">
            ₹{o?.revenue ?? 0}
          </p>
        </div>

        <Link to="/testing/defects" className="card-hover block">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Open Defects</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-3xl font-bold font-mono text-rose-600 mt-2 tabular-nums">
            {o?.openDefects ?? 0}
          </p>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Appointments by Status</h2>
            <span className="text-xs font-mono text-slate-400">{totalStatusAppts} total</span>
          </div>
          {overviewQ.isLoading ? (
            <p className="text-slate-400 text-sm py-6">Loading…</p>
          ) : Object.keys(o?.appointmentsByStatus ?? {}).length === 0 ? (
            <p className="text-slate-400 text-sm py-6">No appointments recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(o!.appointmentsByStatus).map(([status, count]) => (
                <li key={status} className="flex items-center gap-3">
                  <span className="text-xs font-mono uppercase w-28 text-slate-600">{status}</span>
                  <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-primary-600 to-teal-400 h-full rounded-full transition-all"
                      style={{ width: `${(count / (totalStatusAppts || 1)) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-mono font-bold w-8 text-right text-slate-900">
                    {count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Weekly Platform Activity</h2>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-primary-700 inline-flex items-center gap-1">
              Audit trail <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {analyticsQ.isLoading ? (
            <p className="text-slate-400 text-sm py-6">Loading…</p>
          ) : (analyticsQ.data?.weekly ?? []).length === 0 ? (
            <p className="text-slate-400 text-sm py-6">Not enough data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                    <th className="py-2">Week Of</th>
                    <th className="py-2">Appointments</th>
                    <th className="py-2">Revenue</th>
                    <th className="py-2 text-right">Logins</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-xs">
                  {analyticsQ.data!.weekly.map((w) => (
                    <tr key={w.week}>
                      <td className="py-2.5 text-slate-700">{w.week}</td>
                      <td className="py-2.5 font-semibold text-slate-900">{w.appointments}</td>
                      <td className="py-2.5 text-emerald-700 font-semibold">₹{w.revenue}</td>
                      <td className="py-2.5 text-right text-slate-600">{w.logins}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
