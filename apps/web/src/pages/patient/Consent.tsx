import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Doctor = {
  id: string;
  specialization: string;
  profiles: { display_name: string } | { display_name: string }[];
};

type Consent = {
  id: string;
  doctor_id: string;
  scope: string;
  granted_at: string;
  revoked_at: string | null;
  doctor?: { display_name?: string };
};

function displayName(d: Doctor) {
  const p = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
  return p?.display_name ?? 'Unknown';
}

export default function PatientConsent() {
  const qc = useQueryClient();
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [scope, setScope] = useState<'ehr_full' | 'consultation_only'>('ehr_full');

  const doctorsQ = useQuery({
    queryKey: ['doctors'],
    queryFn: () => api.get<{ doctors: Doctor[] }>('/doctors'),
  });

  const consentsQ = useQuery({
    queryKey: ['consents'],
    queryFn: () => api.get<{ consents: Consent[] }>('/consents'),
  });

  const grant = useMutation({
    mutationFn: (body: unknown) => api.post('/consents', body),
    onSuccess: () => {
      setSelectedDoctor('');
      qc.invalidateQueries({ queryKey: ['consents'] });
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api.del(`/consents/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consents'] }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    grant.mutate({ doctorId: selectedDoctor, scope });
  };

  const active = (consentsQ.data?.consents ?? []).filter((c) => !c.revoked_at);
  const revoked = (consentsQ.data?.consents ?? []).filter((c) => c.revoked_at);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Consent management</h1>
        <p className="text-sm text-slate-500 mt-1">
          Control which doctors can access your health record.
        </p>
      </div>

      <div className="card">
        <h2 className="text-lg mb-3">Grant access to a doctor</h2>
        <form className="flex flex-col sm:flex-row gap-3" onSubmit={submit}>
          <select
            className="input flex-1"
            value={selectedDoctor}
            onChange={(e) => setSelectedDoctor(e.target.value)}
            required
          >
            <option value="">Select a doctor…</option>
            {(doctorsQ.data?.doctors ?? []).map((d) => (
              <option key={d.id} value={d.id}>Dr. {displayName(d)} — {d.specialization}</option>
            ))}
          </select>
          <select className="input sm:w-56" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
            <option value="ehr_full">Full EHR access</option>
            <option value="consultation_only">Consultation only</option>
          </select>
          <button type="submit" className="btn-primary" disabled={grant.isPending}>
            {grant.isPending ? 'Granting…' : 'Grant consent'}
          </button>
        </form>
        {grant.isError && (
          <p className="text-sm text-red-600 mt-2">{grant.error instanceof Error ? grant.error.message : 'Failed'}</p>
        )}
      </div>

      <div className="card">
        <h2 className="text-lg mb-3">Active consents</h2>
        {active.length === 0 ? (
          <p className="text-slate-400 text-sm">No active consents.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {active.map((c) => (
              <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">Dr. {c.doctor?.display_name ?? c.doctor_id}</p>
                  <p className="text-xs text-slate-400">
                    {c.scope === 'ehr_full' ? 'Full EHR access' : 'Consultation only'} ·
                    Granted {new Date(c.granted_at).toLocaleDateString()}
                  </p>
                </div>
                <button
                  className="btn-danger text-sm"
                  onClick={() => revoke.mutate(c.id)}
                  disabled={revoke.isPending}
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {revoked.length > 0 && (
        <div className="card">
          <h2 className="text-lg mb-3">Revoked consents</h2>
          <ul className="divide-y divide-slate-100">
            {revoked.map((c) => (
              <li key={c.id} className="py-2 flex justify-between text-sm text-slate-500">
                <span>Dr. {c.doctor?.display_name ?? c.doctor_id}</span>
                <span>Revoked {new Date(c.revoked_at!).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
