import { useQuery } from '@tanstack/react-query';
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">System overview</h1>
        <p className="text-sm text-slate-500 mt-1">All metrics are computed live from the database.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card"><p className="text-3xl font-bold text-primary-700">{o?.counts.patients ?? '—'}</p><p className="text-sm text-slate-500">Patients</p></div>
        <div className="card"><p className="text-3xl font-bold text-primary-700">{o?.counts.doctors ?? '—'}</p><p className="text-sm text-slate-500">Approved doctors</p></div>
        <div className="card"><p className="text-3xl font-bold text-primary-700">{o?.counts.appointments ?? '—'}</p><p className="text-sm text-slate-500">Appointments</p></div>
        <div className="card"><p className="text-3xl font-bold text-primary-700">₹{o?.revenue ?? 0}</p><p className="text-sm text-slate-500">Collected revenue</p></div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <h2 className="text-lg mb-3">Appointments by status</h2>
          {overviewQ.isLoading ? (
            <p className="text-slate-400 text-sm">Loading…</p>
          ) : Object.keys(o?.appointmentsByStatus ?? {}).length === 0 ? (
            <p className="text-slate-400 text-sm">No appointments yet.</p>
          ) : (
            <ul className="space-y-2">
              {Object.entries(o!.appointmentsByStatus).map(([status, count]) => {
                const total = Object.values(o!.appointmentsByStatus).reduce((a, b) => a + b, 0);
                return (
                  <li key={status} className="flex items-center gap-3">
                    <span className="text-sm w-28 capitalize">{status.toLowerCase()}</span>
                    <div className="flex-1 bg-slate-100 rounded-full h-2.5">
                      <div className="bg-primary-600 h-2.5 rounded-full" style={{ width: `${(count / total) * 100}%` }} />
                    </div>
                    <span className="text-sm font-medium w-8 text-right">{count}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="card">
          <h2 className="text-lg mb-3">Weekly activity</h2>
          {analyticsQ.isLoading ? (
            <p className="text-slate-400 text-sm">Loading…</p>
          ) : (analyticsQ.data?.weekly ?? []).length === 0 ? (
            <p className="text-slate-400 text-sm">Not enough data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-100">
                    <th className="py-1">Week of</th><th className="py-1">Appointments</th>
                    <th className="py-1">Revenue</th><th className="py-1">Logins</th>
                  </tr>
                </thead>
                <tbody>
                  {analyticsQ.data!.weekly.map((w) => (
                    <tr key={w.week} className="border-b border-slate-50">
                      <td className="py-1.5">{w.week}</td>
                      <td className="py-1.5">{w.appointments}</td>
                      <td className="py-1.5">₹{w.revenue}</td>
                      <td className="py-1.5">{w.logins}</td>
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
