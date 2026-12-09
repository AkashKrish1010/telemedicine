import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, ScrollText } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

type Log = {
  id: string | number;
  user_id: string | null;
  role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown> | null;
  occurred_at: string;
  profiles?: { display_name?: string } | { display_name?: string }[] | null;
};

const ACTIONS = [
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'REGISTER_PATIENT',
  'REGISTER_DOCTOR',
  'DOCTOR_APPROVED',
  'DOCTOR_REJECTED',
  'APPOINTMENT_BOOKED',
  'APPOINTMENT_STATUS_CHANGED',
  'CONSENT_GRANTED',
  'CONSENT_REVOKED',
  'EHR_READ',
  'EHR_WRITE',
  'PRESCRIPTION_ISSUED',
  'PAYMENT_INITIATED',
  'PAYMENT_COMPLETED',
  'FHIR_EXPORT',
];

export default function AdminAuditLogs() {
  const [action, setAction] = useState('');
  const [role, setRole] = useState('');

  const logsQ = useQuery({
    queryKey: ['audit-logs', action, role],
    queryFn: () =>
      api.get<{ logs: Log[] }>(
        `/admin/audit-logs?${new URLSearchParams(
          Object.entries({ action, role }).filter(([, v]) => v) as [string, string][],
        ).toString()}`,
      ),
  });

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Security Audit Logs</h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable, append-only record of every authentication, EHR read/write, consent, and billing event.
        </p>
      </div>

      <div className="card flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="action">
            Filter by action
          </label>
          <select id="action" className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="label" htmlFor="role">
            Filter by role
          </label>
          <select id="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
            <option value="system">System</option>
          </select>
        </div>
        {(action || role) && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setAction('');
              setRole('');
            }}
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
        )}
      </div>

      {logsQ.isLoading ? (
        <div className="card text-slate-400 text-sm">Loading audit trail…</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-mono uppercase text-slate-400 border-b border-slate-200">
                <th className="py-3 pr-4">Timestamp</th>
                <th className="py-3 pr-4">Actor</th>
                <th className="py-3 pr-4">Role</th>
                <th className="py-3 pr-4">Action</th>
                <th className="py-3 pr-4">Resource</th>
                <th className="py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(logsQ.data?.logs ?? []).map((l) => {
                const p = Array.isArray(l.profiles) ? l.profiles[0] : l.profiles;
                const meta = l.metadata && Object.keys(l.metadata).length > 0 ? JSON.stringify(l.metadata) : '—';
                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 whitespace-nowrap font-mono text-xs text-slate-500">
                      {formatDateTime(l.occurred_at)}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {p?.display_name ?? (l.user_id ? l.user_id.slice(0, 8) : 'system')}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="badge-gray capitalize">{l.role ?? '—'}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={
                          l.action.includes('FAILED') || l.action.includes('REVOKED') || l.action.includes('REJECTED')
                            ? 'badge-red font-mono'
                            : 'badge-teal font-mono'
                        }
                      >
                        {l.action}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">{l.resource_type}</td>
                    <td className="py-3 font-mono text-xs text-slate-400 max-w-xs truncate">{meta}</td>
                  </tr>
                );
              })}
              {(logsQ.data?.logs ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <ScrollText className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                    No matching audit entries.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
