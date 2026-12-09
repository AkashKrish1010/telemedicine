import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth';
import { api } from '@/lib/api';

export default function PatientEhr() {
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['ehr', user?.id],
    queryFn: () => api.get<any>(`/ehr/${user?.id}`),
    enabled: !!user?.id,
  });

  if (isLoading) return <p className="text-slate-400">Loading your health record…</p>;
  if (isError) return <p className="text-red-600">Could not load health record.</p>;

  const { vitals, conditions, allergies, labResults, medications, clinicalNotes } = data ?? {};

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="card">
      <h2 className="text-lg mb-3">{title}</h2>
      {children}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">My health record</h1>
        <p className="text-sm text-slate-500 mt-1">Read-only view of your electronic health record.</p>
      </div>

      <Section title="Current conditions">
        {!conditions?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {conditions.map((c: any) => (
              <li key={c.id} className="py-2 flex justify-between">
                <span>{c.description} <span className="text-slate-400 text-xs">({c.code})</span></span>
                <span className="badge-green">{c.clinical_status}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Allergies">
        {!allergies?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {allergies.map((a: any) => (
              <li key={a.id} className="py-2 flex justify-between">
                <span>{a.substance} → {a.reaction}</span>
                <span className={a.severity === 'severe' ? 'badge-red' : a.severity === 'moderate' ? 'badge-yellow' : 'badge-gray'}>
                  {a.severity}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Medications">
        {!medications?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-1">Drug</th><th className="py-1">Dosage</th><th className="py-1">Frequency</th><th className="py-1">From</th>
                </tr>
              </thead>
              <tbody>
                {medications.map((m: any) => (
                  <tr key={m.id} className="border-b border-slate-50">
                    <td className="py-1.5 font-medium">{m.drug_name}</td>
                    <td className="py-1.5">{m.dosage}</td>
                    <td className="py-1.5">{m.frequency}</td>
                    <td className="py-1.5">{m.start_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Recent vitals">
        {!vitals?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-1">Date</th><th className="py-1">BP</th><th className="py-1">Pulse</th>
                  <th className="py-1">SpO₂</th><th className="py-1">Temp</th><th className="py-1">Weight</th>
                </tr>
              </thead>
              <tbody>
                {vitals.slice(0, 10).map((v: any) => (
                  <tr key={v.id} className="border-b border-slate-50">
                    <td className="py-1.5">{new Date(v.recorded_at).toLocaleDateString()}</td>
                    <td className="py-1.5">{v.bp_systolic != null ? `${v.bp_systolic}/${v.bp_diastolic}` : '—'}</td>
                    <td className="py-1.5">{v.pulse ?? '—'}</td>
                    <td className="py-1.5">{v.spo2 != null ? `${v.spo2}%` : '—'}</td>
                    <td className="py-1.5">{v.temp_c != null ? `${v.temp_c}°C` : '—'}</td>
                    <td className="py-1.5">{v.weight_kg != null ? `${v.weight_kg} kg` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Lab results">
        {!labResults?.length ? (
          <p className="text-sm text-slate-400">None recorded.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-1">Test</th><th className="py-1">Result</th><th className="py-1">Reference</th><th className="py-1">Date</th>
                </tr>
              </thead>
              <tbody>
                {labResults.map((l: any) => (
                  <tr key={l.id} className="border-b border-slate-50">
                    <td className="py-1.5">{l.test_name}</td>
                    <td className="py-1.5 font-medium">{l.result_value} {l.unit}</td>
                    <td className="py-1.5 text-slate-400">{l.reference_range ?? '—'}</td>
                    <td className="py-1.5">{new Date(l.collected_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {clinicalNotes?.length > 0 && (
        <Section title="Clinical notes">
          <ul className="divide-y divide-slate-100">
            {clinicalNotes.map((n: any) => (
              <li key={n.id} className="py-2">
                <p className="text-xs text-slate-400">{new Date(n.created_at).toLocaleString()}</p>
                <p className="text-sm mt-1">{n.payload?.note ?? JSON.stringify(n.payload)}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
