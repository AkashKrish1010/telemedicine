import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { testCaseSchema, type TestCaseInput } from '@telemed/schemas';

type TestCase = TestCaseInput & { id: string; created_at: string };

const MODULES = ['auth', 'appointments', 'consent', 'video', 'prescriptions', 'payments', 'ehr', 'rbac', 'audit', 'fhir', 'testing-dashboard'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const TYPES = ['functional', 'security', 'ui', 'api', 'performance', 'usability'];

const empty: Omit<TestCaseInput, 'steps'> & { steps: string } = {
  suiteId: undefined,
  title: '',
  module: 'auth',
  priority: 'medium',
  type: 'functional',
  preconditions: '',
  steps: '',
  expectedResult: '',
};

export default function TestingCases() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<TestCase | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<typeof empty>({ ...empty });
  const [filterModule, setFilterModule] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const casesQ = useQuery({
    queryKey: ['test-cases', filterModule, filterPriority],
    queryFn: () =>
      api.get<{ cases: TestCase[] }>(
        `/testing/cases?${new URLSearchParams(
          Object.entries({ module: filterModule, priority: filterPriority }).filter(([, v]) => v) as [string, string][],
        ).toString()}`,
      ),
  });

  const save = useMutation({
    mutationFn: async (payload: unknown) => {
      const isEdit = !!editing;
      return isEdit
        ? api.put(`/testing/cases/${editing!.id}`, payload)
        : api.post('/testing/cases', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['test-cases'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      setEditing(null);
      setCreating(false);
      setForm({ ...empty });
      setErrors([]);
    },
  });

  const del = useMutation({
    mutationFn: (id: string) => api.del(`/testing/cases/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['test-cases'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
  });

  const startEdit = (tc: TestCase) => {
    setEditing(tc);
    setCreating(false);
    setForm({ ...tc, steps: tc.steps.join('\n'), suiteId: tc.suiteId ?? undefined });
  };

  const submitForm = (e: FormEvent) => {
    e.preventDefault();
    const parsed = testCaseSchema.safeParse({ ...form, steps: form.steps.split('\n').map((s) => s.trim()).filter(Boolean) });
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => i.message));
      return;
    }
    setErrors([]);
    save.mutate(parsed.data);
  };

  const set = (k: string) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const priorityBadge: Record<string, string> = {
    low: 'badge-gray', medium: 'badge-blue', high: 'badge-yellow', critical: 'badge-red',
  };

  const isFormOpen = creating || !!editing;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div>
          <h1 className="text-2xl">Test cases</h1>
          <p className="text-sm text-slate-500 mt-1">
            {casesQ.data?.cases?.length ?? 0} cases across all modules.
          </p>
        </div>
        <div className="flex gap-2 sm:ml-auto">
          <select className="input sm:w-40" value={filterModule} onChange={(e) => setFilterModule(e.target.value)}>
            <option value="">All modules</option>
            {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select className="input sm:w-36" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <button className="btn-primary" onClick={() => { setCreating(true); setEditing(null); setForm({ ...empty }); }}>
            + New case
          </button>
        </div>
      </div>

      {isFormOpen && (
        <div className="card">
          <h2 className="text-lg mb-4">{editing ? 'Edit test case' : 'New test case'}</h2>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitForm}>
            <div className="sm:col-span-2">
              <label className="label">Title</label>
              <input className="input" value={form.title} onChange={set('title')} required />
            </div>
            <div>
              <label className="label">Module</label>
              <select className="input" value={form.module} onChange={set('module')}>
                {MODULES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select className="input" value={form.priority} onChange={set('priority')}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={set('type')}>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Preconditions</label>
              <input className="input" value={form.preconditions} onChange={set('preconditions')} placeholder="e.g. User must be logged in as a patient" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Test steps (one per line)</label>
              <textarea className="input" rows={4} value={form.steps} onChange={set('steps')} placeholder="1. Navigate to /login&#10;2. Enter email&#10;3. Click Log in" required />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Expected result</label>
              <input className="input" value={form.expectedResult} onChange={set('expectedResult')} required />
            </div>

            {errors.length > 0 && (
              <ul className="sm:col-span-2 text-sm text-red-600 list-disc list-inside">
                {errors.map((e) => <li key={e}>{e}</li>)}
              </ul>
            )}

            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className="btn-primary" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save test case'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => { setCreating(false); setEditing(null); }}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-x-auto">
        {casesQ.isLoading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : (casesQ.data?.cases ?? []).length === 0 ? (
          <p className="text-slate-400 text-sm py-4">No test cases yet. Create the first one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2">ID</th>
                <th className="py-2">Title</th>
                <th className="py-2">Module</th>
                <th className="py-2">Priority</th>
                <th className="py-2">Type</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {casesQ.data!.cases.map((tc) => (
                <tr key={tc.id} className="border-b border-slate-50 group">
                  <td className="py-2 font-mono text-xs text-slate-400">{tc.id.slice(0, 8)}</td>
                  <td className="py-2 font-medium max-w-sm truncate">{tc.title}</td>
                  <td className="py-2"><span className="badge-gray">{tc.module}</span></td>
                  <td className="py-2"><span className={priorityBadge[tc.priority]}>{tc.priority}</span></td>
                  <td className="py-2 text-slate-500">{tc.type}</td>
                  <td className="py-2 text-right">
                    <div className="flex gap-1 justify-end">
                      <button className="btn-secondary text-xs px-2 py-1" onClick={() => startEdit(tc)}>Edit</button>
                      <button className="btn-danger text-xs px-2 py-1" onClick={() => del.mutate(tc.id)} disabled={del.isPending}>Del</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
