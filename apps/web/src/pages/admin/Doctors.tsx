import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Stethoscope, Users, X } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate, formatDoctorName } from '@/lib/format';
import { toast } from '@/store/toast';

type PendingDoctor = {
  id: string;
  specialization: string;
  license_number: string;
  years_experience: number;
  consult_fee: number;
  bio: string;
  profiles: { display_name: string; email: string; phone?: string } | { display_name: string; email: string; phone?: string }[] | null;
};

type Profile = { id: string; email: string; role: string; display_name: string; created_at: string };

function prof(d: PendingDoctor) {
  return Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
}

export default function AdminDoctors() {
  const qc = useQueryClient();
  const [roleFilter, setRoleFilter] = useState('');

  const pendingQ = useQuery({
    queryKey: ['pending-doctors'],
    queryFn: () => api.get<{ doctors: PendingDoctor[] }>('/admin/pending-doctors'),
  });

  const usersQ = useQuery({
    queryKey: ['users', roleFilter],
    queryFn: () =>
      api.get<{ users: Profile[] }>(`/admin/users${roleFilter ? `?role=${roleFilter}` : ''}`),
  });

  const approve = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api.put(`/admin/doctors/${id}/approval`, { approve }),
    onSuccess: (_data, vars) => {
      toast.success(vars.approve ? 'Doctor approved' : 'Doctor rejected');
      qc.invalidateQueries({ queryKey: ['pending-doctors'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      qc.invalidateQueries({ queryKey: ['doctors'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error('Action failed', err instanceof Error ? err.message : 'Error'),
  });

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Doctor Approvals &amp; Users</h1>
        <p className="text-sm text-slate-500 mt-1">
          Verify medical license credentials and review registered user accounts.
        </p>
      </div>

      {/* Pending queue */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
          <Stethoscope className="w-4 h-4 text-primary-700" />
          Pending Doctor Registrations ({(pendingQ.data?.doctors ?? []).length})
        </h2>

        {pendingQ.isLoading ? (
          <div className="card text-slate-400 text-sm">Loading pending registrations…</div>
        ) : (pendingQ.data?.doctors ?? []).length === 0 ? (
          <div className="card text-slate-500 text-sm py-8 text-center">
            No pending doctor registrations in queue.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {(pendingQ.data?.doctors ?? []).map((d) => {
              const p = prof(d);
              return (
                <div key={d.id} className="card-hover flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-slate-900">
                          {formatDoctorName(p?.display_name)}
                        </p>
                        <p className="text-xs font-medium text-primary-700 mt-0.5">
                          {d.specialization} · {d.years_experience} yrs exp
                        </p>
                      </div>
                      <span className="badge-yellow">PENDING</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
                      <div>
                        <span className="text-slate-400 block">License</span>
                        <span className="font-mono font-semibold">{d.license_number}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Consult Fee</span>
                        <span className="font-mono font-semibold">₹{d.consult_fee}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block">Email</span>
                        <span className="font-mono">{p?.email ?? '—'}</span>
                      </div>
                    </div>
                    {d.bio && <p className="mt-3 text-sm text-slate-600">{d.bio}</p>}
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      className="btn-primary flex-1 text-xs py-2"
                      onClick={() => approve.mutate({ id: d.id, approve: true })}
                      disabled={approve.isPending}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve Credential
                    </button>
                    <button
                      type="button"
                      className="btn-danger flex-1 text-xs py-2"
                      onClick={() => approve.mutate({ id: d.id, approve: false })}
                      disabled={approve.isPending}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* User Directory */}
      <div className="card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-primary-700" />
            User Registry
          </h2>
          <div className="flex gap-1.5">
            {['', 'patient', 'doctor', 'admin'].map((r) => (
              <button
                key={r || 'all'}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize border transition-all ${
                  roleFilter === r
                    ? 'bg-obsidian-900 text-white border-obsidian-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                }`}
              >
                {r || 'All'}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                <th className="py-2.5 pr-4">Name</th>
                <th className="py-2.5 pr-4">Email</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 text-right">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(usersQ.data?.users ?? []).map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-medium text-slate-900">{u.display_name}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={
                        u.role === 'admin'
                          ? 'badge-teal capitalize'
                          : u.role === 'doctor'
                            ? 'badge-blue capitalize'
                            : 'badge-gray capitalize'
                      }
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-slate-500">
                    {formatDate(u.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
