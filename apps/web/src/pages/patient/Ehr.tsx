import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Code2, Download, FileWarning, FlaskConical, Pill, Stethoscope, X } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { api } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/format';
import { toast } from '@/store/toast';

export default function PatientEhr() {
  const user = useAuthStore((s) => s.user);
  const [fhirOpen, setFhirOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['ehr', user?.id],
    queryFn: () => api.get<any>(`/ehr/${user?.id}`),
    enabled: !!user?.id,
  });

  const fhirQ = useQuery({
    queryKey: ['fhir-bundle', user?.id],
    queryFn: () => api.get<any>(`/fhir/Bundle/${user?.id}`),
    enabled: !!user?.id && fhirOpen,
  });

  const downloadFhir = async () => {
    try {
      const bundle = fhirQ.data ?? (await api.get<any>(`/fhir/Bundle/${user?.id}`));
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/fhir+json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fhir-r4-bundle-${user?.id?.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('FHIR R4 Bundle exported');
    } catch (err) {
      toast.error('Export failed', err instanceof Error ? err.message : 'Error');
    }
  };

  if (isLoading) return <div className="card text-slate-400">Loading your electronic health record…</div>;
  if (isError) return <div className="card text-rose-600">Could not load health record.</div>;

  const { patient, vitals, conditions, allergies, labResults, medications, clinicalNotes } = data ?? {};
  const latest = vitals?.[0];

  return (
    <div className="space-y-6 w-full">
      {/* Header + FHIR export */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Electronic Health Record</h1>
          <p className="text-sm text-slate-500 mt-1">
            DOB <span className="font-mono">{patient?.date_of_birth ?? '—'}</span> · Gender{' '}
            <span className="capitalize">{patient?.gender ?? '—'}</span> · Blood Type{' '}
            <span className="badge-teal font-mono">{patient?.blood_type ?? 'unknown'}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className="btn-secondary" onClick={() => setFhirOpen(true)}>
            <Code2 className="w-4 h-4 text-primary-700" />
            Inspect FHIR R4 JSON
          </button>
          <button type="button" className="btn-primary" onClick={downloadFhir}>
            <Download className="w-4 h-4" />
            Export FHIR Bundle
          </button>
        </div>
      </div>

      {/* Latest Vitals Telemetry Strip */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Blood Pressure', val: latest?.bp_systolic != null ? `${latest.bp_systolic}/${latest.bp_diastolic}` : '—', unit: 'mmHg' },
          { label: 'Heart Rate', val: latest?.pulse ?? '—', unit: 'bpm' },
          { label: 'Oxygen Saturation', val: latest?.spo2 != null ? `${latest.spo2}%` : '—', unit: 'SpO₂' },
          { label: 'Temperature', val: latest?.temp_c != null ? `${latest.temp_c}°C` : '—', unit: 'Celsius' },
          { label: 'Weight', val: latest?.weight_kg != null ? `${latest.weight_kg} kg` : '—', unit: latest?.height_cm ? `${latest.height_cm} cm` : 'Recorded' },
        ].map((v) => (
          <div key={v.label} className="card">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">{v.label}</p>
            <p className="text-2xl font-bold font-mono text-slate-900 mt-2 tabular-nums">{v.val}</p>
            <p className="text-xs text-slate-500 mt-0.5">{v.unit}</p>
          </div>
        ))}
      </div>

      {/* Conditions & Allergies */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Stethoscope className="w-5 h-5 text-primary-700" />
            <h2 className="text-lg font-semibold text-slate-900">Active &amp; Past Conditions</h2>
          </div>
          {!conditions?.length ? (
            <p className="text-sm text-slate-400">None recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {conditions.map((c: any) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-900">{c.description}</p>
                    <p className="text-xs font-mono text-slate-400 mt-0.5">
                      ICD-10: {c.code} · Onset {c.onset_date}
                    </p>
                  </div>
                  <span className="badge-green capitalize">{c.clinical_status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <FileWarning className="w-5 h-5 text-rose-600" />
            <h2 className="text-lg font-semibold text-slate-900">Allergies &amp; Intolerances</h2>
          </div>
          {!allergies?.length ? (
            <p className="text-sm text-slate-400">None recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {allergies.map((a: any) => (
                <li key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-900">{a.substance}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Reaction: {a.reaction}</p>
                  </div>
                  <span
                    className={
                      a.severity === 'severe'
                        ? 'badge-red'
                        : a.severity === 'moderate'
                          ? 'badge-yellow'
                          : 'badge-gray'
                    }
                  >
                    {a.severity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Medications & Labs */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Pill className="w-5 h-5 text-primary-700" />
            <h2 className="text-lg font-semibold text-slate-900">Medications</h2>
          </div>
          {!medications?.length ? (
            <p className="text-sm text-slate-400">None recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                    <th className="py-2">Drug</th>
                    <th className="py-2">Dosage</th>
                    <th className="py-2">Frequency</th>
                    <th className="py-2">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medications.map((m: any) => (
                    <tr key={m.id}>
                      <td className="py-2.5 font-semibold text-slate-900">{m.drug_name}</td>
                      <td className="py-2.5">{m.dosage}</td>
                      <td className="py-2.5">{m.frequency}</td>
                      <td className="py-2.5 font-mono text-xs text-slate-500">{m.start_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <FlaskConical className="w-5 h-5 text-primary-700" />
            <h2 className="text-lg font-semibold text-slate-900">Laboratory Results</h2>
          </div>
          {!labResults?.length ? (
            <p className="text-sm text-slate-400">None recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                    <th className="py-2">Test</th>
                    <th className="py-2">Result</th>
                    <th className="py-2">Reference</th>
                    <th className="py-2">Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {labResults.map((l: any) => (
                    <tr key={l.id}>
                      <td className="py-2.5 font-medium text-slate-900">{l.test_name}</td>
                      <td className="py-2.5 font-mono font-semibold text-primary-700">
                        {l.result_value} {l.unit}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-slate-400">{l.reference_range ?? '—'}</td>
                      <td className="py-2.5 font-mono text-xs text-slate-500">{formatDate(l.collected_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Vitals History Table */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="w-5 h-5 text-primary-700" />
          <h2 className="text-lg font-semibold text-slate-900">Vitals Timeline</h2>
        </div>
        {!vitals?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                  <th className="py-2">Recorded</th>
                  <th className="py-2">BP</th>
                  <th className="py-2">Pulse</th>
                  <th className="py-2">SpO₂</th>
                  <th className="py-2">Temp</th>
                  <th className="py-2">Weight</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-xs">
                {vitals.slice(0, 12).map((v: any) => (
                  <tr key={v.id}>
                    <td className="py-2.5 text-slate-600">{formatDateTime(v.recorded_at)}</td>
                    <td className="py-2.5 font-semibold text-slate-900">
                      {v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic}` : '—'}
                    </td>
                    <td className="py-2.5">{v.pulse ?? '—'}</td>
                    <td className="py-2.5">{v.spo2 != null ? `${v.spo2}%` : '—'}</td>
                    <td className="py-2.5">{v.temp_c != null ? `${v.temp_c}°C` : '—'}</td>
                    <td className="py-2.5">{v.weight_kg != null ? `${v.weight_kg} kg` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {clinicalNotes?.length > 0 && (
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Clinical Notes</h2>
          <ul className="divide-y divide-slate-100">
            {clinicalNotes.map((n: any) => (
              <li key={n.id} className="py-3">
                <p className="text-xs font-mono text-slate-400">{formatDateTime(n.created_at)}</p>
                <p className="text-sm text-slate-700 mt-1">{n.payload?.note ?? JSON.stringify(n.payload)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* FHIR R4 Inspector Drawer */}
      {fhirOpen && (
        <div className="fixed inset-0 z-50 bg-obsidian-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[88vh] bg-obsidian-950 text-white rounded-3xl border border-teal-500/25 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-400">
                  HL7 FHIR R4 Bundle
                </p>
                <p className="text-sm font-semibold mt-0.5">
                  {fhirQ.data?.entry?.length ?? 0} interoperable resources
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={downloadFhir} className="btn-primary text-xs py-1.5 px-3">
                  <Download className="w-3.5 h-3.5" />
                  Download JSON
                </button>
                <button
                  type="button"
                  onClick={() => setFhirOpen(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 overflow-auto flex-1">
              {fhirQ.isLoading ? (
                <p className="text-sm text-teal-300 font-mono">Building FHIR R4 Bundle…</p>
              ) : (
                <pre className="text-xs font-mono text-teal-100 leading-relaxed whitespace-pre-wrap">
                  {JSON.stringify(fhirQ.data, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
