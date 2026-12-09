import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { defectSchema } from '@telemed/schemas';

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
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', severity: 'minor', priority: 'medium',
    stepsToReproduce: '', caseId: '',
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
      setCreating(false);
      setForm({ title: '', description: '', severity: 'minor', priority: 'medium', stepsToReproduce: '', caseId: '' });
      qc.invalidateQueries({ queryKey: ['defects'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: unknown }) => api.put(`/testing/defects/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['defects'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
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
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid defect');
      return;
    }
    setError(null);
    create.mutate(parsed.data);
  };

  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const sevBadge: Record<string, string> = {
    trivial: 'badge-gray', minor: 'badge-blue', major: 'badge-yellow',
    critical: 'badge-red', blocker: 'badge-red',
  };
  const statusBadge: Record<string, string> = {
    NEW: 'badge-yellow', ASSIGNED: 'badge-blue', FIXED: 'badge-blue',
    VERIFIED: 'badge-green', CLOSED: 'badge-gray', REJECTED: 'badge-gray',
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div>
          <h1 className="text-2xl">Defect tracker</h1>
          <p className="text-sm text-slate-500 mt-1">Full lifecycle: NEW → ASSIGNED → FIXED → VERIFIED → CLOSED.</p>
        </div>
        <div className="flex gap-2 sm:ml-auto">
          <select className="input sm:w-40" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="btn-primary" onClick={() => setCreating(true)}>+ Log defect</button>
        </div>
      </div>

      {creating && (
        <div className="card">
          <h2 className="text-lg mb-4">Log a defect</h2>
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
                {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={set('priority')}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Steps to reproduce</label>
              <textarea className="input" rows={2} value={form.stepsToReproduce} onChange={set('stepsToReproduce')} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Linked test case (optional)</label>
              <select className="input" value={form.caseId} onChange={set('caseId')}>
                <option value="">None</option>
                {(casesQ.data?.cases ?? []).map((c) => (
                  <option key={c.id} value={c.id}>[{c.module}] {c.title}</option>
                ))}
              </select>
            </div>
            {error && <p className="sm:col-span-2 text-sm text-red-600">{error}</p>}
            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className="btn-primary" disabled={create.isPending}>
                {create.isPending ? 'Saving…' : 'Log defect'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {defectsQ.isLoading ? (
        <p className="text-slate-400 text-sm">Loading…</p>
      ) : (defectsQ.data?.defects ?? []).length === 0 ? (
        <div className="card"><p className="text-slate-400 text-sm">No defects logged. Hooray — or start testing harder.</p></div>
      ) : (
        <div className="space-y-3">
          {defectsQ.data!.defects.map((d) => (
            <div key={d.id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{d.title}</p>
                  <p className="text-sm text-slate-600 mt-1">{d.description}</p>
                  {d.cases?.title && (
                    <p className="text-xs text-slate-400 mt-1">Linked: {d.cases.title}</p>
                  )}
                  <p className="text-xs text-slate-400 mt-1">
                    Logged {new Date(d.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:items-end shrink-0">
                  <div className="flex gap-2 flex-wrap">
                    <span className={sevBadge[d.severity] ?? 'badge-gray'}>{d.severity}</span>
                    <span className={statusBadge[d.status] ?? 'badge-gray'}>{d.status}</span>
                  </div>
                  <div className="flex gap-1">
                    {d.status !== 'CLOSED' && d.status !== 'REJECTED' && (
                      <select
                        className="input text-xs w-32 py-1"
                        value=""
                        onChange={(e) => e.target.value && update.mutate({ id: d.id, body: { status: e.target.value, resolutionNotes: `Moved to ${e.target.value}` } })}
                      >
                        <option value="">Move to…</option>
                        {STATUSES.filter((s) => s !== d.status && s !== 'NEW').map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>
              {d.steps_to_reproduce && (
                <pre className="mt-2 text-xs text-slate-500 whitespace-pre-wrap">{d.steps_to_reproduce}</pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
