import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Overview = {
  totals: {
    cases: number; suites: number; runs: number; executions: number;
    passed: number; failed: number; blocked: number;
    defects: number; openDefects: number; passRate: number;
  };
  byModule: Record<string, { total: number; passed: number; failed: number }>;
  defectDensity: number;
};

export default function TestingDashboard() {
  const q = useQuery({
    queryKey: ['testing-overview'],
    queryFn: () => api.get<Overview>('/testing/overview'),
  });

  const t = q.data?.totals;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Software Testing Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">
          Test case management, execution results, and defect tracking — all persisted in the database.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="text-3xl font-bold text-primary-700">{t?.cases ?? '—'}</p>
          <p className="text-sm text-slate-500">Test cases</p>
        </div>
        <div className="card">
          <p className="text-3xl font-bold text-green-600">{t?.passed ?? '—'}</p>
          <p className="text-sm text-slate-500">Passed executions</p>
        </div>
        <div className="card">
          <p className="text-3xl font-bold text-red-600">{t?.failed ?? '—'}</p>
          <p className="text-sm text-slate-500">Failed executions</p>
        </div>
        <div className="card">
          <p className="text-3xl font-bold text-primary-700">{t?.openDefects ?? '—'}</p>
          <p className="text-sm text-slate-500">Open defects</p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="text-lg mb-3">Coverage by module</h2>
          {q.isLoading ? (
            <p className="text-slate-400 text-sm">Loading…</p>
          ) : Object.keys(q.data?.byModule ?? {}).length === 0 ? (
            <p className="text-slate-400 text-sm">
              No executions recorded yet. Create test cases and run them to populate this report.
            </p>
          ) : (
            <ul className="space-y-3">
              {Object.entries(q.data!.byModule).map(([mod, v]) => (
                <li key={mod} className="flex items-center gap-3">
                  <span className="text-sm w-44 truncate">{mod}</span>
                  <div className="flex-1 flex h-2.5 rounded-full overflow-hidden bg-slate-100">
                    <div className="bg-green-500" style={{ width: `${(v.passed / v.total) * 100}%` }} />
                    <div className="bg-red-500" style={{ width: `${(v.failed / v.total) * 100}%` }} />
                  </div>
                  <span className="text-xs text-slate-500 w-16 text-right">
                    {v.passed}/{v.total} pass
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h2 className="text-lg mb-3">Summary metrics</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt>Suites</dt><dd className="font-medium">{t?.suites ?? 0}</dd></div>
            <div className="flex justify-between"><dt>Runs</dt><dd className="font-medium">{t?.runs ?? 0}</dd></div>
            <div className="flex justify-between"><dt>Executions</dt><dd className="font-medium">{t?.executions ?? 0}</dd></div>
            <div className="flex justify-between"><dt>Blocked</dt><dd className="font-medium">{t?.blocked ?? 0}</dd></div>
            <div className="flex justify-between"><dt>Pass rate</dt><dd className="font-medium">{t?.passRate ?? 0}%</dd></div>
            <div className="flex justify-between"><dt>Defects (total)</dt><dd className="font-medium">{t?.defects ?? 0}</dd></div>
            <div className="flex justify-between"><dt>Defect density</dt><dd className="font-medium">{q.data?.defectDensity ?? 0} / case</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
