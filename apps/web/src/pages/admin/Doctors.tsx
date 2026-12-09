import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type PendingDoctor = {
  id: string;
  specialization: string;
  license_number: string;
  years_experience: number;
  consult_fee: number;
  bio: string;
  profiles: { display_name: string; email: string; phone?: string } | { display_name: string; email: string; phone?: string }[];
};

type Profile = { id: string; email: string; role: string; display_name: string; created_at: string };

function prof(d: PendingDoctor) {
  return Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
}

export default function AdminDoctors() {
  const qc = useQueryClient();

  const pendingQ = useQuery({
    queryKey: ['pending-doctors'],
    queryFn: () => api.get<{ doctors: PendingDoctor[] }>('/admin/pending-doctors'),
  });

  const usersQ = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get<{ users: Profile[] }>('/admin/users'),
  });

  const approve = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api.put(`/admin/doctors/${id}/approval`, { approve }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pending-doctors'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Doctor approvals</h1>
        <p className="text-sm text-slate-500 mt-1">Review and activate doctor registrations.</p>
      </div>

      <div className="space-y-3">
        {pendingQ.isLoading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : (pendingQ.data?.doctors ?? []).length === 0 ? (
          <div className="card"><p className="text-slate-500 text-sm">No pending doctor registrations.</p></div>
        ) : (
          (pendingQ.data?.doctors ?? []).map((d) => {
            const p = prof(d);
            return (
              <div key={d.id} className="card">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">Dr. {p?.display_name}</p>
                    <p className="text-sm text-slate-500">
                      {d.specialization} · License {d.license_number} · {d.years_experience} yrs
                    </p>
                    <p className="text-sm text-slate-400">{p?.email} · ₹{d.consult_fee} per consult</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      className="btn-primary text-sm"
                      onClick={() => approve.mutate({ id: d.id, approve: true })}
                      disabled={approve.isPending}
                    >
                      Approve
                    </button>
                    <button
                      className="btn-danger text-sm"
                      onClick={() => approve.mutate({ id: d.id, approve: false })}
                      disabled={approve.isPending}
                    >
                      Reject
                    </button>
                  </div>
                </div>
                {d.bio && <p className="mt-2 text-sm text-slate-600">{d.bio}</p>}
              </div>
            );
          })
        )}
      </div>

      <div className="card">
        <h2 className="text-lg mb-3">All users</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2">Name</th><th className="py-2">Email</th>
                <th className="py-2">Role</th><th className="py-2">Registered</th>
              </tr>
            </thead>
            <tbody>
              {(usersQ.data?.users ?? []).map((u) => (
                <tr key={u.id} className="border-b border-slate-50">
                  <td className="py-2 font-medium">{u.display_name}</td>
                  <td className="py-2">{u.email}</td>
                  <td className="py-2"><span className="badge-blue capitalize">{u.role}</span></td>
                  <td className="py-2 text-slate-500">{new Date(u.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
