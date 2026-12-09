import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Code2,
  FileWarning,
  FlaskConical,
  Pill,
  PlusCircle,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate, formatDateTime, initials } from '@/lib/format';
import { toast } from '@/store/toast';

type Consent = {
  id: string;
  patient_id: string;
  scope: string;
  granted_at: string;
  revoked_at: string | null;
  patient?: { display_name?: string; email?: string };
};

type ChartTab = 'overview' | 'vitals' | 'condition' | 'allergy' | 'lab' | 'medication' | 'note';

export default function DoctorPatients() {
  const qc = useQueryClient();
  const [openPatient, setOpenPatient] = useState<Consent | null>(null);
  const [chartTab, setChartTab] = useState<ChartTab>('overview');

  // Form states for EHR charting
  const [vitalForm, setVitalForm] = useState({ bpSystolic: '120', bpDiastolic: '80', pulse: '74', spo2: '98', tempC: '36.8', weightKg: '68' });
  const [condForm, setCondForm] = useState({ code: '', description: '', clinicalStatus: 'active', onsetDate: new Date().toISOString().slice(0, 10) });
  const [allergyForm, setAllergyForm] = useState({ substance: '', reaction: '', severity: 'moderate' });
  const [labForm, setLabForm] = useState({ testName: '', resultValue: '', unit: '', referenceRange: '' });
  const [medForm, setMedForm] = useState({ drugName: '', dosage: '', frequency: '', startDate: new Date().toISOString().slice(0, 10) });
  const [noteText, setNoteText] = useState('');

  const consentsQ = useQuery({
    queryKey: ['consents'],
    queryFn: () => api.get<{ consents: Consent[] }>('/consents'),
  });

  const active = (consentsQ.data?.consents ?? []).filter((c) => !c.revoked_at);

  const ehrQ = useQuery({
    queryKey: ['ehr', openPatient?.patient_id],
    queryFn: () => api.get<any>(`/ehr/${openPatient!.patient_id}`),
    enabled: !!openPatient?.patient_id,
  });

  const chartMutation = useMutation({
    mutationFn: ({ endpoint, body }: { endpoint: string; body: unknown }) =>
      api.post(`/ehr/${openPatient!.patient_id}/${endpoint}`, body),
    onSuccess: (_data, vars) => {
      toast.success('EHR updated', `Recorded ${vars.endpoint} entry.`);
      qc.invalidateQueries({ queryKey: ['ehr', openPatient?.patient_id] });
      setChartTab('overview');
      setNoteText('');
    },
    onError: (err) => toast.error('Charting failed', err instanceof Error ? err.message : 'Validation error'),
  });

  const exportFhir = async () => {
    if (!openPatient) return;
    try {
      const bundle = await api.get<any>(`/fhir/Bundle/${openPatient.patient_id}`);
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/fhir+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `patient-${openPatient.patient_id.slice(0, 8)}-fhir.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('FHIR R4 Bundle exported');
    } catch (err) {
      toast.error('Export failed', err instanceof Error ? err.message : 'Error');
    }
  };

  const submitVital = (e: FormEvent) => {
    e.preventDefault();
    chartMutation.mutate({
      endpoint: 'vitals',
      body: {
        bpSystolic: vitalForm.bpSystolic ? Number(vitalForm.bpSystolic) : undefined,
        bpDiastolic: vitalForm.bpDiastolic ? Number(vitalForm.bpDiastolic) : undefined,
        pulse: vitalForm.pulse ? Number(vitalForm.pulse) : undefined,
        spo2: vitalForm.spo2 ? Number(vitalForm.spo2) : undefined,
        tempC: vitalForm.tempC ? Number(vitalForm.tempC) : undefined,
        weightKg: vitalForm.weightKg ? Number(vitalForm.weightKg) : undefined,
      },
    });
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Consented Patients</h1>
        <p className="text-sm text-slate-500 mt-1">
          Only patients with an active consent grant appear here. Open any chart to inspect or record clinical entries.
        </p>
      </div>

      {consentsQ.isLoading ? (
        <div className="card text-slate-400 text-sm">Loading consented patients…</div>
      ) : active.length === 0 ? (
        <div className="card text-center py-14">
          <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-600 font-medium">No active patient consents yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            Patients grant EHR access from their Consent Privacy portal.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((c) => (
            <div key={c.id} className="card-hover flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-primary-100 text-primary-800 flex items-center justify-center font-bold text-sm shrink-0">
                  {initials(c.patient?.display_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 truncate">
                    {c.patient?.display_name ?? c.patient_id}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{c.patient?.email ?? ''}</p>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="badge-green">
                      <ShieldCheck className="w-3 h-3" />
                      {c.scope === 'ehr_full' ? 'Full EHR' : 'Consult only'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Since {formatDate(c.granted_at)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() => {
                  setOpenPatient(c);
                  setChartTab('overview');
                }}
              >
                Open EHR Chart &amp; Charting
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Full EHR Charting Modal */}
      {openPatient && (
        <div className="fixed inset-0 bg-obsidian-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-50">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 bg-obsidian-950 text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-teal-400">
                  Patient EHR Chart
                </p>
                <h2 className="text-lg font-semibold text-white">
                  {openPatient.patient?.display_name ?? openPatient.patient_id}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportFhir}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-teal-200 transition-colors"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  FHIR R4 Bundle
                </button>
                <button
                  type="button"
                  onClick={() => setOpenPatient(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chart Action Tabs */}
            <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto">
              {[
                { id: 'overview', label: 'Clinical Summary' },
                { id: 'vitals', label: '+ Record Vitals' },
                { id: 'condition', label: '+ Condition' },
                { id: 'allergy', label: '+ Allergy' },
                { id: 'lab', label: '+ Lab Result' },
                { id: 'medication', label: '+ Medication' },
                { id: 'note', label: '+ Clinical Note' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setChartTab(t.id as ChartTab)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    chartTab === t.id
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto flex-1">
              {ehrQ.isLoading ? (
                <p className="text-slate-400 text-sm py-8 text-center">Loading patient record…</p>
              ) : ehrQ.isError ? (
                <p className="text-rose-600 text-sm py-8 text-center">
                  Access denied or consent revoked for this patient.
                </p>
              ) : chartTab === 'overview' ? (
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-primary-600" /> Latest Vitals
                      </p>
                      {(ehrQ.data?.vitals ?? [])[0] ? (
                        <div className="mt-2 space-y-1 font-mono text-xs text-slate-700">
                          <p>BP: {ehrQ.data.vitals[0].bp_systolic ?? '—'}/{ehrQ.data.vitals[0].bp_diastolic ?? '—'} mmHg</p>
                          <p>Pulse: {ehrQ.data.vitals[0].pulse ?? '—'} bpm · SpO₂: {ehrQ.data.vitals[0].spo2 ?? '—'}%</p>
                          <p>Temp: {ehrQ.data.vitals[0].temp_c ?? '—'}°C · Weight: {ehrQ.data.vitals[0].weight_kg ?? '—'} kg</p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 mt-2">No vitals recorded.</p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5 text-primary-600" /> Conditions
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700">
                        {(ehrQ.data?.conditions ?? []).map((c: any) => (
                          <li key={c.id}>• {c.description} ({c.code})</li>
                        ))}
                        {!(ehrQ.data?.conditions ?? []).length && <li className="text-slate-400">None</li>}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5">
                        <FileWarning className="w-3.5 h-3.5 text-rose-500" /> Allergies
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700">
                        {(ehrQ.data?.allergies ?? []).map((a: any) => (
                          <li key={a.id}>• {a.substance} — {a.reaction} ({a.severity})</li>
                        ))}
                        {!(ehrQ.data?.allergies ?? []).length && <li className="text-slate-400">None</li>}
                      </ul>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5 mb-2">
                        <Pill className="w-3.5 h-3.5 text-primary-600" /> Medications
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {(ehrQ.data?.medications ?? []).map((m: any) => (
                          <li key={m.id}>
                            <span className="font-semibold">{m.drug_name}</span> — {m.dosage}, {m.frequency}
                          </li>
                        ))}
                        {!(ehrQ.data?.medications ?? []).length && <li className="text-slate-400">None</li>}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 flex items-center gap-1.5 mb-2">
                        <FlaskConical className="w-3.5 h-3.5 text-primary-600" /> Lab Results
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {(ehrQ.data?.labResults ?? []).map((l: any) => (
                          <li key={l.id}>
                            <span className="font-semibold">{l.test_name}:</span> {l.result_value} {l.unit}
                          </li>
                        ))}
                        {!(ehrQ.data?.labResults ?? []).length && <li className="text-slate-400">None</li>}
                      </ul>
                    </div>
                  </div>

                  {(ehrQ.data?.clinicalNotes ?? []).length > 0 && (
                    <div className="rounded-2xl border border-slate-200 p-4">
                      <p className="text-xs font-mono uppercase text-slate-400 mb-2">Clinical Notes</p>
                      <ul className="divide-y divide-slate-100 text-xs">
                        {ehrQ.data.clinicalNotes.map((n: any) => (
                          <li key={n.id} className="py-2">
                            <span className="font-mono text-slate-400">{formatDateTime(n.created_at)} — </span>
                            <span className="text-slate-700">{n.payload?.note}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : chartTab === 'vitals' ? (
                <form className="grid gap-4 sm:grid-cols-3 max-w-2xl" onSubmit={submitVital}>
                  <div>
                    <label className="label">Systolic BP</label>
                    <input type="number" className="input" value={vitalForm.bpSystolic} onChange={(e) => setVitalForm({ ...vitalForm, bpSystolic: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Diastolic BP</label>
                    <input type="number" className="input" value={vitalForm.bpDiastolic} onChange={(e) => setVitalForm({ ...vitalForm, bpDiastolic: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Pulse (bpm)</label>
                    <input type="number" className="input" value={vitalForm.pulse} onChange={(e) => setVitalForm({ ...vitalForm, pulse: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">SpO₂ (%)</label>
                    <input type="number" className="input" value={vitalForm.spo2} onChange={(e) => setVitalForm({ ...vitalForm, spo2: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Temp (°C)</label>
                    <input type="number" step="0.1" className="input" value={vitalForm.tempC} onChange={(e) => setVitalForm({ ...vitalForm, tempC: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Weight (kg)</label>
                    <input type="number" step="0.1" className="input" value={vitalForm.weightKg} onChange={(e) => setVitalForm({ ...vitalForm, weightKg: e.target.value })} />
                  </div>
                  <div className="sm:col-span-3">
                    <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>
                      <PlusCircle className="w-4 h-4" />
                      Save Vitals
                    </button>
                  </div>
                </form>
              ) : chartTab === 'condition' ? (
                <form
                  className="grid gap-4 sm:grid-cols-2 max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    chartMutation.mutate({ endpoint: 'conditions', body: condForm });
                  }}
                >
                  <div>
                    <label className="label">ICD-10 Code</label>
                    <input className="input" placeholder="e.g. I10" value={condForm.code} onChange={(e) => setCondForm({ ...condForm, code: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Clinical Status</label>
                    <select className="input" value={condForm.clinicalStatus} onChange={(e) => setCondForm({ ...condForm, clinicalStatus: e.target.value })}>
                      {['active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Description</label>
                    <input className="input" placeholder="e.g. Essential hypertension" value={condForm.description} onChange={(e) => setCondForm({ ...condForm, description: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Onset Date</label>
                    <input type="date" className="input" value={condForm.onsetDate} onChange={(e) => setCondForm({ ...condForm, onsetDate: e.target.value })} required />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>Save Condition</button>
                  </div>
                </form>
              ) : chartTab === 'allergy' ? (
                <form
                  className="grid gap-4 sm:grid-cols-2 max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    chartMutation.mutate({ endpoint: 'allergies', body: allergyForm });
                  }}
                >
                  <div>
                    <label className="label">Substance</label>
                    <input className="input" placeholder="e.g. Sulfa drugs" value={allergyForm.substance} onChange={(e) => setAllergyForm({ ...allergyForm, substance: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Severity</label>
                    <select className="input" value={allergyForm.severity} onChange={(e) => setAllergyForm({ ...allergyForm, severity: e.target.value })}>
                      <option value="mild">mild</option>
                      <option value="moderate">moderate</option>
                      <option value="severe">severe</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Reaction</label>
                    <input className="input" placeholder="e.g. Urticaria" value={allergyForm.reaction} onChange={(e) => setAllergyForm({ ...allergyForm, reaction: e.target.value })} required />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>Save Allergy</button>
                  </div>
                </form>
              ) : chartTab === 'lab' ? (
                <form
                  className="grid gap-4 sm:grid-cols-2 max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    chartMutation.mutate({ endpoint: 'labs', body: labForm });
                  }}
                >
                  <div className="sm:col-span-2">
                    <label className="label">Test Name</label>
                    <input className="input" placeholder="e.g. Fasting Glucose" value={labForm.testName} onChange={(e) => setLabForm({ ...labForm, testName: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Result Value</label>
                    <input className="input" placeholder="e.g. 98" value={labForm.resultValue} onChange={(e) => setLabForm({ ...labForm, resultValue: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Unit</label>
                    <input className="input" placeholder="e.g. mg/dL" value={labForm.unit} onChange={(e) => setLabForm({ ...labForm, unit: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Reference Range</label>
                    <input className="input" placeholder="e.g. 70-99" value={labForm.referenceRange} onChange={(e) => setLabForm({ ...labForm, referenceRange: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>Save Lab Result</button>
                  </div>
                </form>
              ) : chartTab === 'medication' ? (
                <form
                  className="grid gap-4 sm:grid-cols-2 max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    chartMutation.mutate({ endpoint: 'medications', body: medForm });
                  }}
                >
                  <div className="sm:col-span-2">
                    <label className="label">Drug Name</label>
                    <input className="input" placeholder="e.g. Atorvastatin 10mg" value={medForm.drugName} onChange={(e) => setMedForm({ ...medForm, drugName: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Dosage</label>
                    <input className="input" placeholder="e.g. 1 tablet" value={medForm.dosage} onChange={(e) => setMedForm({ ...medForm, dosage: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Frequency</label>
                    <input className="input" placeholder="e.g. nightly" value={medForm.frequency} onChange={(e) => setMedForm({ ...medForm, frequency: e.target.value })} required />
                  </div>
                  <div>
                    <label className="label">Start Date</label>
                    <input type="date" className="input" value={medForm.startDate} onChange={(e) => setMedForm({ ...medForm, startDate: e.target.value })} required />
                  </div>
                  <div className="sm:col-span-2">
                    <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>Save Medication</button>
                  </div>
                </form>
              ) : (
                <form
                  className="space-y-4 max-w-xl"
                  onSubmit={(e) => {
                    e.preventDefault();
                    chartMutation.mutate({ endpoint: 'notes', body: { note: noteText } });
                  }}
                >
                  <div>
                    <label className="label">Clinical Note</label>
                    <textarea
                      className="input"
                      rows={4}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Enter consultation findings, physical exam impressions, or care plan…"
                      required
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={chartMutation.isPending}>
                    Append Clinical Note
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
