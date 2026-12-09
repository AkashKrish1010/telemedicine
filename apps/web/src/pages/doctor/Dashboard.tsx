import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  patient?: { display_name?: string };
};

export default function DoctorDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const appts = data?.appointments ?? [];
  const pending = appts.filter((a) => a.status === 'PENDING');
  const today = appts.filter(
    (a) => new Date(a.slot_start).toDateString() === new Date().toDateString() &&
      ['CONFIRMED', 'IN_CONSULT'].includes(a.status),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Practice dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Your schedule at a glance.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <div className="card">
          <p className="text-3xl font-bold text-primary-700">{pending.length}</p>
          <p className="text-sm text-slate-500">Pending requests</p>
        </div>
        <div className="card">
          <p className="text-3xl font-bold text-primary-700">{today.length}</p>
          <p className="text-sm text-slate-500">Consultations today</p>
        </div>
        <div className="card">
          <p className="text-3xl font-bold text-primary-700">
            {appts.filter((a) => a.status === 'COMPLETED').length}
          </p>
          <p className="text-sm text-slate-500">Completed all-time</p>
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg mb-3">Pending appointment requests</h2>
        {isLoading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : pending.length === 0 ? (
          <p className="text-slate-400 text-sm">No pending requests. All caught up.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pending.map((a) => (
              <li key={a.id} className="py-3">
                <p className="font-medium">{a.patient?.display_name ?? 'Patient'}</p>
                <p className="text-sm text-slate-500">
                  {new Date(a.slot_start).toLocaleString()} · {a.reason}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
