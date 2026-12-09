import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  doctor?: { display_name?: string };
  patient?: { display_name?: string };
};

export default function PatientDashboard() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading } = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const upcoming = (data?.appointments ?? [])
    .filter((a) => ['PENDING', 'CONFIRMED', 'IN_CONSULT'].includes(a.status))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Hello, {user?.fullName?.split(' ')[0] ?? 'there'}</h1>
        <p className="text-slate-500 text-sm mt-1">Your appointments and health summary.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="card md:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg">Upcoming appointments</h2>
            <Link to="/patient/appointments" className="text-sm text-primary-700 font-medium">View all</Link>
          </div>
          {isLoading ? (
            <p className="text-sm text-slate-400">Loading…</p>
          ) : upcoming.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-slate-500">No upcoming appointments.</p>
              <Link to="/patient/appointments" className="btn-primary mt-4 inline-block">Book an appointment</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((a) => (
                <li key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-800">Dr. {a.doctor?.display_name ?? 'Doctor'}</p>
                    <p className="text-sm text-slate-500">
                      {new Date(a.slot_start).toLocaleString()} · {a.reason}
                    </p>
                  </div>
                  <span className={a.status === 'PENDING' ? 'badge-yellow' : a.status === 'CONFIRMED' ? 'badge-green' : 'badge-blue'}>
                    {a.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-5">
          <div className="card">
            <h2 className="text-lg mb-3">Quick actions</h2>
            <div className="space-y-2">
              <Link to="/patient/appointments" className="btn-primary w-full text-center block">Book appointment</Link>
              <Link to="/patient/ehr" className="btn-secondary w-full text-center block">View health record</Link>
              <Link to="/patient/consent" className="btn-secondary w-full text-center block">Manage consents</Link>
            </div>
          </div>
          <div className="card bg-primary-50 border-primary-100">
            <p className="text-sm text-primary-800">
              Your health data is shared with doctors only while an active consent exists.
              Review your consents anytime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
