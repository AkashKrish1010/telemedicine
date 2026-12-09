import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, ShieldCheck, ShieldOff } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate, formatDoctorName } from '@/lib/format';
import { toast } from '@/store/toast';

type Doctor = {
  id: string;
  specialization: string;
  profiles: { display_name: string } | { display_name: string }[] | null;
};

type Consent = {
  id: string;
  doctor_id: string;
  scope: string;
  granted_at: string;
  revoked_at: string | null;
  doctor?: { display_name?: string } | null;
};

function displayName(d: Doctor) {
  const p = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
  return formatDoctorName(p?.display_name);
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
      toast.success('Consent granted', 'Selected doctor can now inspect your EHR.');
      setSelectedDoctor('');
      qc.invalidateQueries({ queryKey: ['consents'] });
    },
    onError: (err) => toast.error('Grant failed', err instanceof Error ? err.message : 'Error'),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api.del(`/consents/${id}`),
    onSuccess: () => {
      toast.info('Consent revoked', 'Doctor access has been blocked immediately.');
      qc.invalidateQueries({ queryKey: ['consents'] });
    },
    onError: (err) => toast.error('Revoke failed', err instanceof Error ? err.message : 'Error'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    grant.mutate({ doctorId: selectedDoctor, scope });
  };

  const active = (consentsQ.data?.consents ?? []).filter((c) => !c.revoked_at);
  const revoked = (consentsQ.data?.consents ?? []).filter((c) => c.revoked_at);

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Consent &amp; Privacy Control</h1>
        <p className="text-sm text-slate-500 mt-1">
          Zero-trust EHR gating: grant or revoke practitioner access to your health record and FHIR bundle.
        </p>
      </div>

      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Lock className="w-4 h-4 text-primary-700" />
          <h2 className="text-lg font-semibold text-slate-900">Grant access to a doctor</h2>
        </div>
        <form className="grid gap-3 sm:grid-cols-12" onSubmit={submit}>
          <select
            className="input sm:col-span-6"
            value={selectedDoctor}
            onChange={(e) => setSelectedDoctor(e.target.value)}
            required
          >
            <option value="">Select an approved doctor…</option>
            {(doctorsQ.data?.doctors ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {displayName(d)} — {d.specialization}
              </option>
            ))}
          </select>
          <select
            className="input sm:col-span-4"
            value={scope}
            onChange={(e) => setScope(e.target.value as typeof scope)}
          >
            <option value="ehr_full">Full EHR &amp; FHIR Bundle access</option>
            <option value="consultation_only">Consultation only</option>
          </select>
          <button type="submit" className="btn-primary sm:col-span-2" disabled={grant.isPending}>
            {grant.isPending ? 'Granting…' : 'Grant access'}
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-lg font-semibold text-slate-900">Active consents</h2>
            </div>
            <span className="badge-green">{active.length} active</span>
          </div>

          {active.length === 0 ? (
            <p className="text-slate-400 text-sm py-6 text-center">No active consents granted.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {active.map((c) => (
                <li key={c.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {formatDoctorName(c.doctor?.display_name ?? c.doctor_id.slice(0, 8))}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className="badge-teal mr-2">
                        {c.scope === 'ehr_full' ? 'Full EHR' : 'Consultation only'}
                      </span>
                      Granted {formatDate(c.granted_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-danger text-xs py-1.5 px-3"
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

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldOff className="w-5 h-5 text-slate-400" />
              <h2 className="text-lg font-semibold text-slate-900">Revoked history</h2>
            </div>
            <span className="badge-gray">{revoked.length}</span>
          </div>

          {revoked.length === 0 ? (
            <p className="text-slate-400 text-sm py-6 text-center">No revoked consents on record.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {revoked.map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between text-sm text-slate-500">
                  <span className="font-medium text-slate-700">
                    {formatDoctorName(c.doctor?.display_name ?? c.doctor_id.slice(0, 8))}
                  </span>
                  <span className="font-mono text-xs">Revoked {formatDate(c.revoked_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
