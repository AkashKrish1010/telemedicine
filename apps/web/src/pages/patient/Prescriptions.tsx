import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Pill } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { formatDateTime, formatDoctorName } from '@/lib/format';
import { toast } from '@/store/toast';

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
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => api.get<{ prescriptions: Prescription[] }>('/prescriptions'),
  });

  const downloadPdf = async (rx: Prescription) => {
    const id = rx.id;
    setDownloadingId(id);
    try {
      if (!token?.startsWith('mock_')) {
        const res = await fetch(`/api/prescriptions/${id}/pdf`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && res.headers.get('content-type')?.includes('application/pdf')) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `prescription-${id.slice(0, 8)}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
          toast.success('Prescription downloaded', `Ref ${id.slice(0, 8).toUpperCase()}`);
          return;
        }
      }

      // Client-side fallback when backend PDF endpoint is disconnected
      const summary = [
        'MEDICONNECT — ELECTRONIC PRESCRIPTION',
        `Reference: ${id.slice(0, 8).toUpperCase()}`,
        `Doctor: ${formatDoctorName(rx.doctor?.display_name)}`,
        `Issued: ${formatDateTime(rx.issued_at)}`,
        `Diagnosis: ${rx.diagnosis}`,
        '',
        'Medications:',
        ...rx.drugs.map(
          (d, i) =>
            `  ${i + 1}. ${d.drugName} — ${d.dosage}, ${d.frequency} for ${d.durationDays} days${d.instructions ? ` (${d.instructions})` : ''}`,
        ),
        rx.notes ? `\nNotes: ${rx.notes}` : '',
      ].join('\n');
      const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prescription-${id.slice(0, 8)}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Prescription summary downloaded', `Ref ${id.slice(0, 8).toUpperCase()}`);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">E-Prescriptions</h1>
        <p className="text-sm text-slate-500 mt-1">
          Digitally issued prescriptions available as signed-reference A4 PDFs.
        </p>
      </div>

      {isLoading ? (
        <div className="card text-slate-400 text-sm">Loading prescriptions…</div>
      ) : (data?.prescriptions ?? []).length === 0 ? (
        <div className="card text-center py-14">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-600 font-medium">No prescriptions issued yet.</p>
          <p className="text-xs text-slate-400 mt-1">
            Doctors issue digital prescriptions once a consultation is completed.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {(data?.prescriptions ?? []).map((rx) => (
            <div key={rx.id} className="card-hover flex flex-col justify-between">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary-50 border border-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                      <Pill className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">
                        {formatDoctorName(rx.doctor?.display_name)}
                      </p>
                      <p className="text-xs font-mono text-slate-400">
                        {formatDateTime(rx.issued_at)} · Ref {rx.id.slice(0, 8).toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-primary text-xs py-2 px-3.5"
                    disabled={downloadingId === rx.id}
                    onClick={() => downloadPdf(rx)}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === rx.id ? 'Generating…' : 'Download PDF'}
                  </button>
                </div>

                <div className="mt-4">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Diagnosis
                  </span>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">{rx.diagnosis}</p>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-100">
                        <th className="py-2">Medication</th>
                        <th className="py-2">Dosage</th>
                        <th className="py-2">Frequency</th>
                        <th className="py-2 text-right">Days</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {rx.drugs.map((d, i) => (
                        <tr key={i}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-slate-900">{d.drugName}</p>
                            {d.instructions && (
                              <p className="text-xs text-slate-400">{d.instructions}</p>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">{d.dosage}</td>
                          <td className="py-2.5 pr-3">{d.frequency}</td>
                          <td className="py-2.5 text-right font-mono">{d.durationDays}d</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {rx.notes && (
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Clinical notes:</span> {rx.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
