import { FormEvent, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bug, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { defectSchema } from '@telemed/schemas';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/store/toast';

type Defect = {
  id: string;
  title: string;
  description: string;
  severity: string;
  priority: string;
  status: string;
  steps_to_reproduce: string;
  resolution_notes: string;
  created_at: string;
  updated_at: string;
  cases?: { title?: string; module?: string } | null;
  assignee?: { display_name?: string } | null;
};

type TestCase = { id: string; title: string; module: string };

const SEVERITIES = ['trivial', 'minor', 'major', 'critical', 'blocker'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['NEW', 'ASSIGNED', 'FIXED', 'VERIFIED', 'CLOSED', 'REJECTED'];

export default function TestingDefects() {
  const qc = useQueryClient();
  const location = useLocation();
  const prefill = (location.state as { caseId?: string; executionId?: string; title?: string } | null) ?? null;

  const [creating, setCreating] = useState(!!prefill);
  const [form, setForm] = useState({
    title: prefill?.title ? `Failure: ${prefill.title}` : '',
    description: '',
    severity: 'major',
    priority: 'high',
    stepsToReproduce: '',
    caseId: prefill?.caseId ?? '',
    executionId: prefill?.executionId ?? '',
  });
  const [filterStatus, setFilterStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  const defectsQ = useQuery({
    queryKey: ['defects', filterStatus],
    queryFn: () =>
      api.get<{ defects: Defect[] }>(
        `/testing/defects?${filterStatus ? `status=${filterStatus}` : ''}`,
      ),
  });

  const casesQ = useQuery({
    queryKey: ['test-cases'],
    queryFn: () => api.get<{ cases: TestCase[] }>('/testing/cases'),
  });

  const create = useMutation({
    mutationFn: (payload: unknown) => api.post('/testing/defects', payload),
    onSuccess: () => {
      toast.success('Defect logged');
      setCreating(false);
      setForm({ title: '', description: '', severity: 'minor', priority: 'medium', stepsToReproduce: '', caseId: '', executionId: '' });
      qc.invalidateQueries({ queryKey: ['defects'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err) => toast.error('Failed to log defect', err instanceof Error ? err.message : 'Error'),
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) => api.put(`/testing/defects/${id}`, body),
    onSuccess: (_data, vars: any) => {
      toast.success(`Defect moved to ${vars.body?.status}`);
      qc.invalidateQueries({ queryKey: ['defects'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
    },
    onError: (err) => toast.error('Update failed', err instanceof Error ? err.message : 'Error'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = defectSchema.safeParse({
      title: form.title,
      description: form.description,
      severity: form.severity,
      priority: form.priority,
      stepsToReproduce: form.stepsToReproduce,
      caseId: form.caseId || undefined,
      executionId: form.executionId || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid defect');
      return;
    }
    setError(null);
    create.mutate(parsed.data);
  };

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const sevBadge: Record<string, string> = {
    trivial: 'badge-gray',
    minor: 'badge-blue',
    major: 'badge-yellow',
    critical: 'badge-red',
    blocker: 'badge-red',
  };
  const statusBadge: Record<string, string> = {
    NEW: 'badge-yellow',
    ASSIGNED: 'badge-blue',
    FIXED: 'badge-teal',
    VERIFIED: 'badge-green',
    CLOSED: 'badge-gray',
    REJECTED: 'badge-gray',
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Defect Tracker</h1>
          <p className="text-sm text-slate-500 mt-1">
            Full lifecycle governance: NEW → ASSIGNED → FIXED → VERIFIED → CLOSED.
          </p>
        </div>
        <div className="flex gap-2">
          <select className="input sm:w-44" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            <Plus className="w-4 h-4" />
            Log Defect
          </button>
        </div>
      </div>

      {creating && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Log a defect</h2>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div className="sm:col-span-2">
              <label className="label">Title</label>
              <input className="input" value={form.title} onChange={set('title')} required />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <textarea className="input" rows={3} value={form.description} onChange={set('description')} required />
            </div>
            <div>
              <label className="label">Severity</label>
              <select className="input" value={form.severity} onChange={set('severity')}>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={set('priority')}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Steps to reproduce</label>
              <textarea className="input font-mono text-xs" rows={3} value={form.stepsToReproduce} onChange={set('stepsToReproduce')} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Linked test case (optional)</label>
              <select className="input" value={form.caseId} onChange={set('caseId')}>
                <option value="">None</option>
                {(casesQ.data?.cases ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.module}] {c.title}
                  </option>
                ))}
              </select>
            </div>
            {error && <p className="sm:col-span-2 text-sm text-rose-600">{error}</p>}
            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className="btn-primary" disabled={create.isPending}>
                {create.isPending ? 'Saving…' : 'Log defect'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {defectsQ.isLoading ? (
        <div className="card text-slate-400 text-sm">Loading defects…</div>
      ) : (defectsQ.data?.defects ?? []).length === 0 ? (
        <div className="card text-center py-14">
          <Bug className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-600 font-medium">No defects match this status.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {defectsQ.data!.defects.map((d) => (
            <div key={d.id} className="card-hover flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={sevBadge[d.severity] ?? 'badge-gray'}>{d.severity}</span>
                      <span className={statusBadge[d.status] ?? 'badge-gray'}>{d.status}</span>
                      {d.cases?.module && <span className="badge-gray font-mono">{d.cases.module}</span>}
                    </div>
                    <h3 className="font-semibold text-slate-900 mt-2">{d.title}</h3>
                  </div>
                </div>

                <p className="text-sm text-slate-600 mt-2">{d.description}</p>
                {d.cases?.title && (
                  <p className="text-xs text-primary-700 font-medium mt-2">
                    Linked case: {d.cases.title}
                  </p>
                )}
                {d.steps_to_reproduce && (
                  <pre className="mt-3 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-mono text-slate-600 whitespace-pre-wrap">
                    {d.steps_to_reproduce}
                  </pre>
                )}
                {d.resolution_notes && (
                  <p className="mt-2 text-xs text-emerald-700 font-medium">
                    Resolution: {d.resolution_notes}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs font-mono text-slate-400">
                  Logged {formatDateTime(d.created_at)}
                </span>
                {d.status !== 'CLOSED' && d.status !== 'REJECTED' && (
                  <select
                    className="input text-xs w-36 py-1.5"
                    value=""
                    onChange={(e) =>
                      e.target.value &&
                      update.mutate({
                        id: d.id,
                        body: {
                          status: e.target.value,
                          resolutionNotes: `Transitioned to ${e.target.value}`,
                        },
                      })
                    }
                  >
                    <option value="">Move status…</option>
                    {STATUSES.filter((s) => s !== d.status && s !== 'NEW').map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
