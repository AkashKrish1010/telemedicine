import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Bug,
  CheckCircle2,
  ClipboardCheck,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { api } from '@/lib/api';

type Overview = {
  totals: {
    cases: number;
    suites: number;
    runs: number;
    executions: number;
    passed: number;
    failed: number;
    blocked: number;
    defects: number;
    openDefects: number;
    passRate: number;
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
    <div className="space-y-7 w-full">
      <div className="rounded-3xl bg-obsidian-950 text-white p-7 sm:p-9 relative overflow-hidden bg-clinical-grid">
        <div className="absolute -right-24 -top-24 w-80 h-80 bg-teal-500/20 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-teal-300">
              Software Testing Capstone
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-white font-normal mt-1.5">
              Quality Assurance Studio
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Manage test cases, execute regression runs, and track defects from discovery to
              verification — computed live from persisted execution rows.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/testing/runs"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 font-semibold text-sm transition-all"
            >
              <PlayCircle className="w-4 h-4" />
              Execute Test Run
            </Link>
            <Link
              to="/testing/cases"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition-all"
            >
              <ClipboardCheck className="w-4 h-4 text-teal-300" />
              Manage Cases ({t?.cases ?? 0})
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Test Cases</span>
            <ClipboardCheck className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
            {t?.cases ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Passed</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-emerald-600 mt-2 tabular-nums">
            {t?.passed ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Failed</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-rose-600 mt-2 tabular-nums">
            {t?.failed ?? '—'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Pass Rate</span>
            <PlayCircle className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-primary-700 mt-2 tabular-nums">
            {t?.passRate ?? 0}%
          </p>
        </div>

        <Link to="/testing/defects" className="card-hover block">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase text-slate-400">Open Defects</span>
            <Bug className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold font-mono text-amber-600 mt-2 tabular-nums">
            {t?.openDefects ?? '—'}
          </p>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Execution Coverage by Module</h2>
          {q.isLoading ? (
            <p className="text-slate-400 text-sm py-6">Loading…</p>
          ) : Object.keys(q.data?.byModule ?? {}).length === 0 ? (
            <p className="text-slate-400 text-sm py-6">
              No executions recorded yet. Create test cases and execute a run to populate coverage.
            </p>
          ) : (
            <ul className="space-y-3.5">
              {Object.entries(q.data!.byModule).map(([mod, v]) => (
                <li key={mod} className="flex items-center gap-3">
                  <span className="text-xs font-mono font-semibold w-36 truncate text-slate-700">
                    {mod}
                  </span>
                  <div className="flex-1 flex h-3 rounded-full overflow-hidden bg-slate-100">
                    <div
                      className="bg-emerald-500"
                      style={{ width: `${(v.passed / v.total) * 100}%` }}
                    />
                    <div
                      className="bg-rose-500"
                      style={{ width: `${(v.failed / v.total) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-slate-500 w-24 text-right">
                    {v.passed}/{v.total} pass
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Quality Metrics</h2>
          <dl className="divide-y divide-slate-100 text-sm">
            {[
              ['Test Suites', t?.suites ?? 0],
              ['Total Runs', t?.runs ?? 0],
              ['Executions Logged', t?.executions ?? 0],
              ['Blocked', t?.blocked ?? 0],
              ['Overall Pass Rate', `${t?.passRate ?? 0}%`],
              ['Total Defects', t?.defects ?? 0],
              ['Defect Density', `${q.data?.defectDensity ?? 0} / case`],
            ].map(([k, v]) => (
              <div key={String(k)} className="py-2.5 flex justify-between items-center">
                <dt className="text-slate-500">{k}</dt>
                <dd className="font-mono font-semibold text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
