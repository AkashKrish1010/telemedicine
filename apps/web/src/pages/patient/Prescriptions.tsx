import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';

type Prescription = {
  id: string;
  diagnosis: string;
  drugs: { drugName: string; dosage: string; frequency: string; durationDays: number; instructions?: string }[];
  notes: string;
  issued_at: string;
  doctor?: { display_name?: string };
};

export default function PatientPrescriptions() {
  const token = useAuthStore((s) => s.accessToken);
  const { data, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => api.get<{ prescriptions: Prescription[] }>('/prescriptions'),
  });

  const downloadPdf = async (id: string) => {
    const res = await fetch(`/api/prescriptions/${id}/pdf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      alert('Could not download the prescription. Please try again.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prescription-${id.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">My prescriptions</h1>
        <p className="text-sm text-slate-500 mt-1">Issued by your doctors after consultations.</p>
      </div>

      {isLoading ? (
        <p className="text-slate-400 text-sm">Loading…</p>
      ) : (data?.prescriptions ?? []).length === 0 ? (
        <div className="card text-center py-10">
          <p className="text-slate-500">No prescriptions yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {(data?.prescriptions ?? []).map((rx) => (
            <div key={rx.id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">Dr. {rx.doctor?.display_name ?? 'Doctor'}</p>
                  <p className="text-xs text-slate-400">
                    Issued {new Date(rx.issued_at).toLocaleString()} · Ref {rx.id.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <button className="btn-primary" onClick={() => downloadPdf(rx.id)}>Download PDF</button>
              </div>
              <p className="mt-3 text-sm"><span className="font-medium">Diagnosis:</span> {rx.diagnosis}</p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-100">
                      <th className="py-1">Medication</th><th className="py-1">Dosage</th>
                      <th className="py-1">Frequency</th><th className="py-1">Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rx.drugs.map((d, i) => (
                      <tr key={i} className="border-b border-slate-50">
                        <td className="py-1.5 font-medium">{d.drugName}</td>
                        <td className="py-1.5">{d.dosage}</td>
                        <td className="py-1.5">{d.frequency}</td>
                        <td className="py-1.5">{d.durationDays}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rx.notes && <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Notes:</span> {rx.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
