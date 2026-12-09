import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FolderPlus, Play, PlayCircle, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { toast } from '@/store/toast';

type Suite = {
  id: string;
  name: string;
  description: string;
  test_cases?: { count: number }[];
};

type Run = {
  id: string;
  suite_id: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  suites?: { name: string } | null;
  executions?: { status: string }[];
};

type Execution = {
  id: string;
  run_id: string;
  case_id: string;
  status: string;
  actual_result: string;
  executed_at: string | null;
  test_cases?: {
    id: string;
    title: string;
    module: string;
    priority: string;
    steps: string[];
    expected_result: string;
  } | null;
};

export default function TestingRuns() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [newSuiteOpen, setNewSuiteOpen] = useState(false);
  const [suiteName, setSuiteName] = useState('');
  const [suiteDesc, setSuiteDesc] = useState('');
  const [selectedSuiteId, setSelectedSuiteId] = useState('');
  const [actualNotes, setActualNotes] = useState<Record<string, string>>({});

  const suitesQ = useQuery({
    queryKey: ['test-suites'],
    queryFn: () => api.get<{ suites: Suite[] }>('/testing/suites'),
  });

  const runsQ = useQuery({
    queryKey: ['test-runs'],
    queryFn: () => api.get<{ runs: Run[] }>('/testing/runs'),
  });

  const execsQ = useQuery({
    queryKey: ['run-executions', selectedRunId],
    queryFn: () => api.get<{ executions: Execution[] }>(`/testing/runs/${selectedRunId}/executions`),
    enabled: !!selectedRunId,
  });

  const createSuite = useMutation({
    mutationFn: (body: { name: string; description: string }) => api.post('/testing/suites', body),
    onSuccess: () => {
      toast.success('Test suite created');
      setNewSuiteOpen(false);
      setSuiteName('');
      setSuiteDesc('');
      qc.invalidateQueries({ queryKey: ['test-suites'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
    onError: (err) => toast.error('Suite creation failed', err instanceof Error ? err.message : 'Error'),
  });

  const startRun = useMutation({
    mutationFn: (suiteId: string) => api.post<{ run: Run }>('/testing/runs', { suiteId }),
    onSuccess: (res) => {
      toast.success('Test run started');
      qc.invalidateQueries({ queryKey: ['test-runs'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
      setSelectedRunId(res.run.id);
    },
    onError: (err) => toast.error('Could not start run', err instanceof Error ? err.message : 'Error'),
  });

  const recordExec = useMutation({
    mutationFn: ({ id, status, actualResult }: { id: string; status: string; actualResult: string }) =>
      api.put(`/testing/executions/${id}`, { status, actualResult }),
    onSuccess: (_data, vars) => {
      toast.success(`Recorded ${vars.status}`);
      qc.invalidateQueries({ queryKey: ['run-executions', selectedRunId] });
      qc.invalidateQueries({ queryKey: ['test-runs'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
    onError: (err) => toast.error('Failed to record execution', err instanceof Error ? err.message : 'Error'),
  });

  const completeRun = useMutation({
    mutationFn: (runId: string) => api.put(`/testing/runs/${runId}/complete`, {}),
    onSuccess: (res: any) => {
      toast.success('Test run closed', res?.message);
      qc.invalidateQueries({ queryKey: ['test-runs'] });
      qc.invalidateQueries({ queryKey: ['testing-overview'] });
    },
    onError: (err) => toast.error('Could not complete run', err instanceof Error ? err.message : 'Error'),
  });

  const submitSuite = (e: FormEvent) => {
    e.preventDefault();
    createSuite.mutate({ name: suiteName, description: suiteDesc });
  };

  const suites = suitesQ.data?.suites ?? [];
  const runs = runsQ.data?.runs ?? [];
  const activeRun = runs.find((r) => r.id === selectedRunId) ?? null;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Test Suites &amp; Execution Runs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Launch regression runs from suites and record PASS, FAIL, BLOCKED, or SKIPPED results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            className="input sm:w-56"
            value={selectedSuiteId || suites[0]?.id || ''}
            onChange={(e) => setSelectedSuiteId(e.target.value)}
          >
            {suites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.test_cases?.[0]?.count ?? 0} cases)
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary"
            disabled={startRun.isPending || suites.length === 0}
            onClick={() => startRun.mutate(selectedSuiteId || suites[0]?.id)}
          >
            <Play className="w-4 h-4" />
            Start New Run
          </button>
          <button type="button" className="btn-secondary" onClick={() => setNewSuiteOpen((v) => !v)}>
            <FolderPlus className="w-4 h-4" />
            New Suite
          </button>
        </div>
      </div>

      {newSuiteOpen && (
        <form onSubmit={submitSuite} className="card grid gap-4 sm:grid-cols-12 items-end">
          <div className="sm:col-span-4">
            <label className="label">Suite Name</label>
            <input
              className="input"
              value={suiteName}
              onChange={(e) => setSuiteName(e.target.value)}
              placeholder="e.g. Sprint 4 Security Smoke"
              required
            />
          </div>
          <div className="sm:col-span-6">
            <label className="label">Description</label>
            <input
              className="input"
              value={suiteDesc}
              onChange={(e) => setSuiteDesc(e.target.value)}
              placeholder="Scope of this test suite"
            />
          </div>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" className="btn-primary w-full" disabled={createSuite.isPending}>
              Create
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Runs list */}
        <div className="card xl:col-span-4 space-y-3 h-fit">
          <h2 className="text-lg font-semibold text-slate-900">Execution Runs ({runs.length})</h2>
          {runsQ.isLoading ? (
            <p className="text-sm text-slate-400">Loading runs…</p>
          ) : runs.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No runs started yet.</p>
          ) : (
            <div className="space-y-2.5">
              {runs.map((r) => {
                const execs = r.executions ?? [];
                const passCount = execs.filter((e) => e.status === 'PASS').length;
                const failCount = execs.filter((e) => e.status === 'FAIL').length;
                const isSelected = selectedRunId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRunId(r.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all ${
                      isSelected
                        ? 'bg-obsidian-950 text-white border-obsidian-950 shadow-md'
                        : 'bg-slate-50/70 hover:bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm truncate">
                        {r.suites?.name ?? 'Test Suite'}
                      </span>
                      <span
                        className={
                          r.status === 'COMPLETED'
                            ? 'badge-green'
                            : r.status === 'RUNNING'
                              ? 'badge-teal'
                              : 'badge-yellow'
                        }
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className={`text-xs font-mono mt-1.5 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      {formatDateTime(r.started_at)}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3 text-xs font-mono">
                      <span className="text-emerald-500">{passCount} PASS</span>
                      <span className="text-rose-500">{failCount} FAIL</span>
                      <span className={isSelected ? 'text-slate-400' : 'text-slate-400'}>
                        {execs.length} total
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Executions panel */}
        <div className="card xl:col-span-8">
          {!selectedRunId ? (
            <div className="py-16 text-center">
              <PlayCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-600 font-medium">Select a test run to inspect or record executions</p>
              <p className="text-xs text-slate-400 mt-1">
                Or start a new run from any test suite using the controls above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {activeRun?.suites?.name ?? 'Run'} — Executions
                  </h2>
                  <p className="text-xs font-mono text-slate-400">
                    Run ID: {selectedRunId.slice(0, 8)} · Status: {activeRun?.status}
                  </p>
                </div>
                {activeRun?.status === 'RUNNING' && (
                  <button
                    type="button"
                    className="btn-primary text-xs py-2 px-3.5"
                    disabled={completeRun.isPending}
                    onClick={() => completeRun.mutate(selectedRunId)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Close Run
                  </button>
                )}
              </div>

              {execsQ.isLoading ? (
                <p className="text-sm text-slate-400 py-8 text-center">Loading executions…</p>
              ) : (execsQ.data?.executions ?? []).length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  This suite has no test cases assigned yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {(execsQ.data?.executions ?? []).map((ex) => {
                    const tc = ex.test_cases;
                    const noteVal = actualNotes[ex.id] ?? ex.actual_result ?? '';
                    return (
                      <div key={ex.id} className="rounded-2xl border border-slate-200 p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="badge-gray font-mono">{tc?.module ?? 'module'}</span>
                              <p className="font-semibold text-sm text-slate-900">{tc?.title ?? ex.case_id}</p>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Expected: {tc?.expected_result ?? '—'}
                            </p>
                          </div>
                          <span
                            className={
                              ex.status === 'PASS'
                                ? 'badge-green'
                                : ex.status === 'FAIL'
                                  ? 'badge-red'
                                  : ex.status === 'BLOCKED'
                                    ? 'badge-yellow'
                                    : 'badge-gray'
                            }
                          >
                            {ex.status}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            className="input text-xs py-1.5 flex-1"
                            placeholder="Actual result / observation…"
                            value={noteVal}
                            onChange={(e) =>
                              setActualNotes((prev) => ({ ...prev, [ex.id]: e.target.value }))
                            }
                          />
                          <div className="flex gap-1.5 shrink-0 flex-wrap">
                            {(['PASS', 'FAIL', 'BLOCKED', 'SKIPPED'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={recordExec.isPending}
                                onClick={() =>
                                  recordExec.mutate({
                                    id: ex.id,
                                    status: st,
                                    actualResult: noteVal || (st === 'PASS' ? 'As expected' : ''),
                                  })
                                }
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                                  st === 'PASS'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : st === 'FAIL'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                            {ex.status === 'FAIL' && (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate('/testing/defects', {
                                    state: { caseId: ex.case_id, executionId: ex.id, title: tc?.title },
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 inline-flex items-center gap-1"
                              >
                                <XCircle className="w-3 h-3" />
                                Log Defect
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
