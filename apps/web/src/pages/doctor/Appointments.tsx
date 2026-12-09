import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, FileText, Plus, Trash2, Video, X } from 'lucide-react';
import { api } from '@/lib/api';
import { prescriptionSchema } from '@telemed/schemas';
import { appointmentBadge, formatDateTime } from '@/lib/format';
import { toast } from '@/store/toast';
import { TeleconsultRoom } from '@/components/TeleconsultRoom';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  meeting_id?: string;
  patient_id: string;
  patient?: { display_name?: string; id?: string };
};

type Drug = { drugName: string; dosage: string; frequency: string; durationDays: number; instructions: string };

const emptyDrug: Drug = { drugName: '', dosage: '', frequency: '', durationDays: 7, instructions: '' };
const FILTERS = ['ALL', 'PENDING', 'CONFIRMED', 'IN_CONSULT', 'COMPLETED', 'CANCELLED', 'REJECTED'] as const;

export default function DoctorAppointments() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string>('ALL');
  const [rxFor, setRxFor] = useState<Appointment | null>(null);
  const [activeCall, setActiveCall] = useState<Appointment | null>(null);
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
    onSuccess: (_data, vars) => {
      toast.success(
        `Consultation ${vars.status.toLowerCase()}`,
        vars.status === 'COMPLETED' ? 'An invoice has been generated for the patient.' : undefined,
      );
      qc.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error('Action failed', err instanceof Error ? err.message : 'Error'),
  });

  const issueRx = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ prescription: { id: string } }>('/prescriptions', payload),
    onSuccess: () => {
      toast.success('E-prescription issued', 'Patient can now download the A4 PDF.');
      setRxFor(null);
      setDiagnosis('');
      setDrugs([{ ...emptyDrug }]);
      setNotes('');
      setRxError(null);
      qc.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to issue prescription';
      setRxError(msg);
      toast.error('Prescription failed', msg);
    },
  });

  const submitRx = (e: FormEvent) => {
    e.preventDefault();
    if (!rxFor) return;
    const pid = rxFor.patient_id ?? rxFor.patient?.id;
    const parsed = prescriptionSchema.safeParse({
      appointmentId: rxFor.id,
      patientId: pid,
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

  const setDrug = (i: number, k: keyof Drug) => (e: { target: { value: string } }) =>
    setDrugs((ds) =>
      ds.map((d, idx) =>
        idx === i ? { ...d, [k]: k === 'durationDays' ? Number(e.target.value) : e.target.value } : d,
      ),
    );

  const appts = (apptsQ.data?.appointments ?? []).filter(
    (a) => filter === 'ALL' || a.status === filter,
  );

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Consultations</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage requests, run live video consultations, and issue signed e-prescriptions.
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                filter === f
                  ? 'bg-obsidian-900 text-white border-obsidian-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {apptsQ.isLoading ? (
        <div className="card text-slate-400 text-sm">Loading appointments…</div>
      ) : appts.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-slate-500 text-sm">No appointments match the current filter.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {appts.map((a) => (
            <div key={a.id} className="card-hover flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base font-semibold text-slate-900">
                    {a.patient?.display_name ?? 'Patient'}
                  </p>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">{formatDateTime(a.slot_start)}</p>
                  <p className="text-sm text-slate-700 mt-2">{a.reason}</p>
                </div>
                <span className={appointmentBadge(a.status)}>{a.status}</span>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                {a.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: a.id, status: 'CONFIRMED' })}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn-danger text-xs py-1.5 px-3"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: a.id, status: 'REJECTED' })}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </>
                )}
                {a.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    className="btn-primary text-xs py-1.5 px-3"
                    disabled={setStatus.isPending}
                    onClick={() => {
                      setStatus.mutate({ id: a.id, status: 'IN_CONSULT' });
                      setActiveCall(a);
                    }}
                  >
                    <Video className="w-3.5 h-3.5" />
                    Start Video Consultation
                  </button>
                )}
                {a.status === 'IN_CONSULT' && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary text-xs py-1.5 px-3"
                      onClick={() => setActiveCall(a)}
                    >
                      <Video className="w-3.5 h-3.5" />
                      Video Room
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: a.id, status: 'COMPLETED' })}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complete Visit
                    </button>
                  </>
                )}
                {(a.status === 'COMPLETED' || a.status === 'IN_CONSULT') && (
                  <button
                    type="button"
                    className="btn-secondary text-xs py-1.5 px-3"
                    onClick={() => {
                      setRxFor(a);
                      setRxError(null);
                    }}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Issue Prescription
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prescription Modal */}
      {rxFor && (
        <div className="fixed inset-0 bg-obsidian-950/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Issue E-Prescription
                </h2>
                <p className="text-xs text-slate-500">
                  Patient: {rxFor.patient?.display_name ?? 'Patient'} · {formatDateTime(rxFor.slot_start)}
                </p>
              </div>
              <button type="button" className="btn-secondary text-xs py-1.5 px-3" onClick={() => setRxFor(null)}>
                Close
              </button>
            </div>

            <form className="space-y-4" onSubmit={submitRx}>
              <div>
                <label className="label" htmlFor="diagnosis">
                  Diagnosis
                </label>
                <input
                  id="diagnosis"
                  className="input"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="e.g. Essential hypertension, stable"
                  required
                />
              </div>

              <div className="space-y-3">
                {drugs.map((d, i) => (
                  <div key={i} className="border border-slate-200 bg-slate-50/70 rounded-2xl p-4 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2 flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-wider text-slate-500">
                        Medication #{i + 1}
                      </span>
                      {drugs.length > 1 && (
                        <button
                          type="button"
                          className="text-xs text-rose-600 hover:text-rose-700 font-semibold inline-flex items-center gap-1"
                          onClick={() => setDrugs((ds) => ds.filter((_, idx) => idx !== i))}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        className="input"
                        value={d.drugName}
                        onChange={setDrug(i, 'drugName')}
                        placeholder="Drug name & strength (e.g. Amlodipine 5mg)"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Dosage</label>
                      <input
                        className="input"
                        value={d.dosage}
                        onChange={setDrug(i, 'dosage')}
                        placeholder="1 tablet"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Frequency</label>
                      <input
                        className="input"
                        value={d.frequency}
                        onChange={setDrug(i, 'frequency')}
                        placeholder="once daily"
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Duration (days)</label>
                      <input
                        type="number"
                        min={1}
                        max={365}
                        className="input"
                        value={d.durationDays}
                        onChange={setDrug(i, 'durationDays')}
                        required
                      />
                    </div>
                    <div>
                      <label className="label">Instructions</label>
                      <input
                        className="input"
                        value={d.instructions}
                        onChange={setDrug(i, 'instructions')}
                        placeholder="after breakfast"
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={() => setDrugs((ds) => [...ds, { ...emptyDrug }])}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add medication
                </button>
              </div>

              <div>
                <label className="label" htmlFor="rx-notes">
                  Clinical notes
                </label>
                <textarea
                  id="rx-notes"
                  className="input"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Follow-up advice or monitoring instructions…"
                />
              </div>

              {rxError && (
                <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3" role="alert">
                  {rxError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setRxFor(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={issueRx.isPending}>
                  {issueRx.isPending ? 'Issuing…' : 'Issue E-Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeCall && (
        <TeleconsultRoom
          appointmentId={activeCall.id}
          meetingId={activeCall.meeting_id}
          peerName={activeCall.patient?.display_name ?? 'Patient'}
          peerRole="Patient"
          reason={activeCall.reason}
          slotStart={activeCall.slot_start}
          status={activeCall.status}
          canComplete
          onComplete={() => {
            setStatus.mutate({ id: activeCall.id, status: 'COMPLETED' });
            setActiveCall(null);
          }}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
