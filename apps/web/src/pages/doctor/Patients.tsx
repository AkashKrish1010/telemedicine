import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Consent = {
  id: string;
  patient_id: string;
  granted_at: string;
  revoked_at: string | null;
  patient?: { display_name?: string; email?: string };
};

export default function DoctorPatients() {
  const [openPatient, setOpenPatient] = useState<string | null>(null);

  const consentsQ = useQuery({
    queryKey: ['consents'],
    queryFn: () => api.get<{ consents: Consent[] }>('/consents'),
  });

  const active = (consentsQ.data?.consents ?? []).filter((c) => !c.revoked_at);

  const ehrQ = useQuery({
    queryKey: ['ehr', openPatient],
    queryFn: () => api.get<any>(`/ehr/${openPatient}`),
    enabled: !!openPatient,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Consented patients</h1>
        <p className="text-sm text-slate-500 mt-1">
          Only patients who granted you consent appear here.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {consentsQ.isLoading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : active.length === 0 ? (
          <p className="text-slate-400 text-sm">No active consents yet.</p>
        ) : (
          active.map((c) => (
            <div key={c.id} className="card">
              <p className="font-medium">{c.patient?.display_name ?? c.patient_id}</p>
              <p className="text-xs text-slate-400">
                Consent since {new Date(c.granted_at).toLocaleDateString()}
              </p>
              <button
                className="btn-primary text-sm mt-3"
                onClick={() => setOpenPatient(c.patient_id)}
              >
                View health record
              </button>
            </div>
          ))
        )}
      </div>

      {openPatient && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="text-lg">Health record</h2>
              <button className="btn-secondary text-sm" onClick={() => setOpenPatient(null)}>Close</button>
            </div>

            {ehrQ.isLoading ? (
              <p className="text-slate-400 text-sm mt-4">Loading record…</p>
            ) : ehrQ.isError ? (
              <p className="text-red-600 text-sm mt-4">Access denied or record unavailable.</p>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <h3 className="font-medium">Conditions</h3>
                  <ul className="list-disc list-inside text-sm text-slate-600 mt-1">
                    {(ehrQ.data?.conditions ?? []).map((c: any) => (
                      <li key={c.id}>{c.description} ({c.clinical_status})</li>
                    ))}
                    {!(ehrQ.data?.conditions ?? []).length && <li className="list-none text-slate-400">None</li>}
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium">Allergies</h3>
                  <ul className="list-disc list-inside text-sm text-slate-600 mt-1">
                    {(ehrQ.data?.allergies ?? []).map((a: any) => (
                      <li key={a.id}>{a.substance} — {a.reaction} ({a.severity})</li>
                    ))}
                    {!(ehrQ.data?.allergies ?? []).length && <li className="list-none text-slate-400">None</li>}
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium">Current medications</h3>
                  <ul className="list-disc list-inside text-sm text-slate-600 mt-1">
                    {(ehrQ.data?.medications ?? []).map((m: any) => (
                      <li key={m.id}>{m.drug_name}, {m.dosage}, {m.frequency}</li>
                    ))}
                    {!(ehrQ.data?.medications ?? []).length && <li className="list-none text-slate-400">None</li>}
                  </ul>
                </div>
                <div>
                  <h3 className="font-medium">Recent vitals</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    {(ehrQ.data?.vitals ?? [])[0]
                      ? `BP ${ehrQ.data.vitals[0].bp_systolic ?? '—'}/${ehrQ.data.vitals[0].bp_diastolic ?? '—'} · Pulse ${ehrQ.data.vitals[0].pulse ?? '—'} · SpO₂ ${ehrQ.data.vitals[0].spo2 ?? '—'}%`
                      : 'No vitals recorded.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
