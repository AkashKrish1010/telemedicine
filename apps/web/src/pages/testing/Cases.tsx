import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { testCaseSchema, type TestCaseInput } from '@telemed/schemas';
import { toast } from '@/store/toast';

type TestCaseRow = {
  id: string;
  suite_id: string | null;
  title: string;
  module: TestCaseInput['module'];
  priority: TestCaseInput['priority'];
  type: TestCaseInput['type'];
  preconditions?: string;
  steps: string[];
  expected_result?: string;
  expectedResult?: string;
  created_at: string;
  suites?: { id: string; name: string } | null;
};

type Suite = { id: string; name: string; description: string };

const MODULES = ['auth', 'appointments', 'consent', 'video', 'prescriptions', 'payments', 'ehr', 'rbac', 'audit', 'fhir', 'testing-dashboard'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const TYPES = ['functional', 'security', 'ui', 'api', 'performance', 'usability'];

const emptyForm = {
  suiteId: '',
  title: '',
  module: 'auth' as TestCaseInput['module'],
  priority: 'medium' as TestCaseInput['priority'],
  type: 'functional' as TestCaseInput['type'],
  preconditions: '',
  steps: '',
  expectedResult: '',
};

export default function TestingCases() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<TestCaseRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [filterModule, setFilterModule] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

  const suitesQ = useQuery({
    queryKey: ['test-suites'],
    queryFn: () => api.get<{ suites: Suite[] }>('/testing/suites'),
  });

  const casesQ = useQuery({
    queryKey: ['test-cases', filterModule, filterPriority],
    queryFn: () =>
      api.get<{ cases: TestCaseRow[] }>(
        `/testing/cases?${new URLSearchParams(
          Object.entries({ module: filterModule, priority: filterPriority }).filter(([, v]) => v) as [string, string][],
        ).toString()}`,
      ),
  });

  const save = useMutation({
    mutationFn: async (payload: unknown) => {
      return editing
        ? api.put(`/testing/cases/${editing.id}`, payload)
        : api.post('/testing/cases', payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Test case updated' : 'Test case created');
      qc.invalidateQueries({ queryKey: ['test-cases'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      qc.invalidateQueries({ queryKey: ['test-suites'] });
      setEditing(null);
      setCreating(false);
      setForm({ ...emptyForm });
      setErrors([]);
    },
    onError: (err) => toast.error('Save failed', err instanceof Error ? err.message : 'Error'),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.del(`/testing/cases/${id}`),
    onSuccess: () => {
      toast.info('Test case deleted');
      qc.invalidateQueries({ queryKey: ['test-cases'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      qc.invalidateQueries({ queryKey: ['test-suites'] });
    },
    onError: (err) => toast.error('Delete failed', err instanceof Error ? err.message : 'Error'),
  });

  const startEdit = (tc: TestCaseRow) => {
    setEditing(tc);
    setCreating(false);
    setErrors([]);
    setForm({
      suiteId: tc.suite_id ?? '',
      title: tc.title,
      module: tc.module,
      priority: tc.priority,
      type: tc.type,
      preconditions: tc.preconditions ?? '',
      steps: (tc.steps ?? []).join('\n'),
      expectedResult: tc.expected_result ?? tc.expectedResult ?? '',
    });
  };

  const submitForm = (e: FormEvent) => {
    e.preventDefault();
    const parsed = testCaseSchema.safeParse({
      suiteId: form.suiteId || undefined,
      title: form.title,
      module: form.module,
      priority: form.priority,
      type: form.type,
      preconditions: form.preconditions,
      steps: form.steps.split('\n').map((s) => s.trim()).filter(Boolean),
      expectedResult: form.expectedResult,
    });
    if (!parsed.success) {
      setErrors(parsed.error.issues.map((i) => i.message));
      return;
    }
    setErrors([]);
    save.mutate(parsed.data);
  };

  const set = (k: keyof typeof emptyForm) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const priorityBadge: Record<string, string> = {
    low: 'badge-gray',
    medium: 'badge-blue',
    high: 'badge-yellow',
    critical: 'badge-red',
  };

  const isFormOpen = creating || !!editing;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Test Cases</h1>
          <p className="text-sm text-slate-500 mt-1">
            {casesQ.data?.cases?.length ?? 0} cases persisted across all clinical &amp; security modules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="input sm:w-44" value={filterModule} onChange={(e) => setFilterModule(e.target.value)}>
            <option value="">All modules</option>
            {MODULES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select className="input sm:w-40" value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setCreating(true);
              setEditing(null);
              setErrors([]);
              setForm({ ...emptyForm, suiteId: suitesQ.data?.suites?.[0]?.id ?? '' });
            }}
          >
            <Plus className="w-4 h-4" />
            New Test Case
          </button>
        </div>
      </div>

      {isFormOpen && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {editing ? 'Edit test case' : 'Create test case'}
          </h2>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={submitForm}>
            <div className="sm:col-span-2">
              <label className="label">Title</label>
              <input className="input" value={form.title} onChange={set('title')} required />
            </div>
            <div>
              <label className="label">Test Suite</label>
              <select className="input" value={form.suiteId} onChange={set('suiteId')}>
                <option value="">Unassigned</option>
                {(suitesQ.data?.suites ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Module</label>
              <select className="input" value={form.module} onChange={set('module')}>
                {MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m}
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
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.type} onChange={set('type')}>
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Preconditions</label>
              <input
                className="input"
                value={form.preconditions}
                onChange={set('preconditions')}
                placeholder="e.g. User must be logged in as an approved doctor"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Test steps (one per line)</label>
              <textarea
                className="input font-mono text-xs"
                rows={4}
                value={form.steps}
                onChange={set('steps')}
                placeholder={'1. Navigate to /login\n2. Enter credentials\n3. Click Sign in'}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Expected result</label>
              <input
                className="input"
                value={form.expectedResult}
                onChange={set('expectedResult')}
                required
              />
            </div>

            {errors.length > 0 && (
              <ul className="sm:col-span-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 list-disc list-inside">
                {errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}

            <div className="sm:col-span-2 flex gap-2">
              <button type="submit" className="btn-primary" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save test case'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                  setErrors([]);
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-x-auto">
        {casesQ.isLoading ? (
          <p className="text-slate-400 text-sm py-6">Loading test cases…</p>
        ) : (casesQ.data?.cases ?? []).length === 0 ? (
          <p className="text-slate-400 text-sm py-8 text-center">No test cases match the current filters.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                <th className="py-3 pr-3">ID</th>
                <th className="py-3 pr-3">Title</th>
                <th className="py-3 pr-3">Suite</th>
                <th className="py-3 pr-3">Module</th>
                <th className="py-3 pr-3">Priority</th>
                <th className="py-3 pr-3">Type</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {casesQ.data!.cases.map((tc) => {
                const isExp = expandedId === tc.id;
                return (
                  <>
                    <tr key={tc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono text-xs text-slate-400">{tc.id.slice(0, 8)}</td>
                      <td className="py-3 pr-3 font-medium text-slate-900">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExp ? null : tc.id)}
                          className="inline-flex items-center gap-1.5 text-left hover:text-primary-700"
                        >
                          {isExp ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
                          {tc.title}
                        </button>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">{tc.suites?.name ?? '—'}</td>
                      <td className="py-3 pr-3">
                        <span className="badge-gray font-mono">{tc.module}</span>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={priorityBadge[tc.priority]}>{tc.priority}</span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-500">{tc.type}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            className="btn-secondary text-xs py-1 px-2.5"
                            onClick={() => startEdit(tc)}
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-danger text-xs py-1 px-2.5"
                            onClick={() => del.mutate(tc.id)}
                            disabled={del.isPending}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExp && (
                      <tr key={`${tc.id}-detail`} className="bg-slate-50/80">
                        <td colSpan={7} className="p-4 text-xs space-y-2">
                          {tc.preconditions && (
                            <p className="text-slate-600">
                              <span className="font-semibold">Preconditions:</span> {tc.preconditions}
                            </p>
                          )}
                          <div>
                            <span className="font-semibold text-slate-700">Steps:</span>
                            <ol className="list-decimal list-inside mt-1 space-y-0.5 text-slate-600">
                              {(tc.steps ?? []).map((st, idx) => (
                                <li key={idx}>{st}</li>
                              ))}
                            </ol>
                          </div>
                          <p className="text-emerald-800">
                            <span className="font-semibold">Expected Result:</span>{' '}
                            {tc.expected_result ?? tc.expectedResult ?? '—'}
                          </p>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
