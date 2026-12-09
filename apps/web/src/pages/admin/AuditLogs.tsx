import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Log = {
  id: number;
  user_id: string | null;
  role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: unknown;
  occurred_at: string;
  profiles?: { display_name?: string } | { display_name?: string }[] | null;
};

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
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl">Audit logs</h1>
        <p className="text-sm text-slate-500 mt-1">
          Immutable, append-only record of every security-relevant event.
        </p>
      </div>

      <div className="card flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label className="label" htmlFor="action">Filter by action</label>
          <select id="action" className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {['LOGIN', 'LOGIN_FAILED', 'LOGOUT', 'REGISTER_PATIENT', 'REGISTER_DOCTOR', 'DOCTOR_APPROVED',
              'DOCTOR_REJECTED', 'APPOINTMENT_BOOKED', 'APPOINTMENT_STATUS_CHANGED', 'CONSENT_GRANTED',
              'CONSENT_REVOKED', 'EHR_READ', 'EHR_WRITE', 'PRESCRIPTION_ISSUED', 'PAYMENT_COMPLETED',
              'FHIR_EXPORT'].map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div className="flex-1">
          <label className="label" htmlFor="role">Filter by role</label>
          <select id="role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="admin">Admin</option>
            <option value="system">System</option>
          </select>
        </div>
      </div>

      {logsQ.isLoading ? (
        <p className="text-slate-400 text-sm">Loading logs…</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-2">Time</th><th className="py-2">User</th><th className="py-2">Role</th>
                <th className="py-2">Action</th><th className="py-2">Resource</th>
              </tr>
            </thead>
            <tbody>
              {(logsQ.data?.logs ?? []).map((l) => {
                const p = Array.isArray(l.profiles) ? l.profiles[0] : l.profiles;
                return (
                  <tr key={l.id} className="border-b border-slate-50">
                    <td className="py-2 whitespace-nowrap text-slate-500">
                      {new Date(l.occurred_at).toLocaleString()}
                    </td>
                    <td className="py-2">{p?.display_name ?? (l.user_id ? l.user_id.slice(0, 8) : 'system')}</td>
                    <td className="py-2 capitalize">{l.role ?? '—'}</td>
                    <td className="py-2 font-medium">{l.action}</td>
                    <td className="py-2 text-slate-500">{l.resource_type}</td>
                  </tr>
                );
              })}
              {(logsQ.data?.logs ?? []).length === 0 && (
                <tr><td colSpan={5} className="py-4 text-center text-slate-400">No matching log entries.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
