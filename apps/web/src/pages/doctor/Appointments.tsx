import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { prescriptionSchema } from '@telemed/schemas';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  patient_id: string;
  patient?: { display_name?: string };
};

type Drug = { drugName: string; dosage: string; frequency: string; durationDays: number; instructions: string };

const emptyDrug: Drug = { drugName: '', dosage: '', frequency: '', durationDays: 7, instructions: '' };

export default function DoctorAppointments() {
  const qc = useQueryClient();
  const [rxFor, setRxFor] = useState<Appointment | null>(null);
  const [diagnosis, setDiagnosis] = useState('');
  const [drugs, setDrugs] = useState<Drug[]>([{ ...emptyDrug }]);
  const [notes, setNotes] = useState('');
  const [rxError, setRxError] = useState<string | null>(null);

  const apptsQ = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put(`/appointments/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  });

  const issueRx = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ prescription: { id: string } }>('/prescriptions', payload),
    onSuccess: () => {
      setRxFor(null);
      setDiagnosis('');
      setDrugs([{ ...emptyDrug }]);
      setNotes('');
      qc.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => setRxError(err instanceof Error ? err.message : 'Failed to issue prescription'),
  });

  const submitRx = (e: FormEvent) => {
    e.preventDefault();
    if (!rxFor) return;
    const parsed = prescriptionSchema.safeParse({
      appointmentId: rxFor.id,
      patientId: rxFor.patient_id,
      diagnosis,
      drugs,
      notes,
    });
    if (!parsed.success) {
      setRxError(parsed.error.issues[0]?.message ?? 'Invalid prescription');
      return;
    }
    setRxError(null);
    issueRx.mutate(parsed.data);
  };

  const setDrug = (i: number, k: keyof Drug) => (
    e: { target: { value: string } },
  ) =>
    setDrugs((ds) =>
      ds.map((d, idx) => (idx === i ? { ...d, [k]: k === 'durationDays' ? Number(e.target.value) : e.target.value } : d)),
    );

  const appts = apptsQ.data?.appointments ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">My appointments</h1>
        <p className="text-sm text-slate-500 mt-1">
          Confirm requests, run consultations, and issue prescriptions when complete.
        </p>
      </div>

      {apptsQ.isLoading ? (
        <p className="text-slate-400 text-sm">Loading…</p>
      ) : appts.length === 0 ? (
        <div className="card"><p className="text-slate-500 text-sm">No appointments booked yet.</p></div>
      ) : (
        <div className="space-y-3">
          {appts.map((a) => (
            <div key={a.id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{a.patient?.display_name ?? 'Patient'}</p>
                  <p className="text-sm text-slate-500">
                    {new Date(a.slot_start).toLocaleString()} · {a.reason}
                  </p>
                </div>
                <span className={
                  a.status === 'PENDING' ? 'badge-yellow'
                  : a.status === 'CONFIRMED' ? 'badge-green'
                  : a.status === 'IN_CONSULT' ? 'badge-blue'
                  : a.status === 'COMPLETED' ? 'badge-blue'
                  : 'badge-gray'
                }>{a.status}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {a.status === 'PENDING' && (
                  <>
                    <button className="btn-primary text-sm" onClick={() => setStatus.mutate({ id: a.id, status: 'CONFIRMED' })}>Accept</button>
                    <button className="btn-danger text-sm" onClick={() => setStatus.mutate({ id: a.id, status: 'REJECTED' })}>Reject</button>
                  </>
                )}
                {a.status === 'CONFIRMED' && (
                  <button className="btn-primary text-sm" onClick={() => setStatus.mutate({ id: a.id, status: 'IN_CONSULT' })}>Start consultation</button>
                )}
                {a.status === 'IN_CONSULT' && (
                  <button className="btn-primary text-sm" onClick={() => setStatus.mutate({ id: a.id, status: 'COMPLETED' })}>Complete</button>
                )}
                {a.status === 'COMPLETED' && (
                  <button className="btn-secondary text-sm" onClick={() => setRxFor(a)}>Issue prescription</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rxFor && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h2 className="text-lg">
                Prescription for {rxFor.patient?.display_name ?? 'patient'}
              </h2>
              <button className="btn-secondary text-sm" onClick={() => setRxFor(null)}>Close</button>
            </div>

            <form className="mt-4 space-y-4" onSubmit={submitRx}>
              <div>
                <label className="label" htmlFor="diagnosis">Diagnosis</label>
                <input
                  id="diagnosis"
                  className="input"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-3">
                {drugs.map((d, i) => (
                  <div key={i} className="border border-slate-200 rounded-lg p-3 grid gap-2 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="label">Medication {i + 1}</label>
                      <input className="input" value={d.drugName} onChange={setDrug(i, 'drugName')} placeholder="e.g. Amlodipine 5mg" required />
                    </div>
                    <div>
                      <label className="label">Dosage</label>
                      <input className="input" value={d.dosage} onChange={setDrug(i, 'dosage')} placeholder="e.g. 1 tablet" required />
                    </div>
                    <div>
                      <label className="label">Frequency</label>
                      <input className="input" value={d.frequency} onChange={setDrug(i, 'frequency')} placeholder="e.g. once daily" required />
                    </div>
                    <div>
                      <label className="label">Duration (days)</label>
                      <input type="number" min={1} max={365} className="input" value={d.durationDays} onChange={setDrug(i, 'durationDays')} required />
                    </div>
                    <div>
                      <label className="label">Instructions</label>
                      <input className="input" value={d.instructions} onChange={setDrug(i, 'instructions')} placeholder="e.g. after meals" />
                    </div>
                    {drugs.length > 1 && (
                      <div className="sm:col-span-2 text-right">
                        <button
                          type="button"
                          className="btn-danger text-xs"
                          onClick={() => setDrugs((ds) => ds.filter((_, idx) => idx !== i))}
                        >
                          Remove medication
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  className="btn-secondary text-sm"
                  onClick={() => setDrugs((ds) => [...ds, { ...emptyDrug }])}
                >
                  + Add medication
                </button>
              </div>

              <div>
                <label className="label" htmlFor="rx-notes">Notes</label>
                <textarea id="rx-notes" className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>

              {rxError && <p className="text-sm text-red-600" role="alert">{rxError}</p>}

              <button className="btn-primary" disabled={issueRx.isPending}>
                {issueRx.isPending ? 'Issuing…' : 'Issue prescription'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
