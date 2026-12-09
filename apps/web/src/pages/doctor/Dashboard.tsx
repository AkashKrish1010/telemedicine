import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Users,
  Video,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { appointmentBadge, formatDateTime, formatDoctorName } from '@/lib/format';
import { toast } from '@/store/toast';
import { TeleconsultRoom } from '@/components/TeleconsultRoom';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  meeting_id?: string;
  patient?: { display_name?: string; email?: string };
};

export default function DoctorDashboard() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [activeCall, setActiveCall] = useState<Appointment | null>(null);

  const apptsQ = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const consentsQ = useQuery({
    queryKey: ['consents'],
    queryFn: () => api.get<{ consents: { revoked_at: string | null }[] }>('/consents'),
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put(`/appointments/${id}`, { status }),
    onSuccess: (_data, vars) => {
      toast.success(`Appointment ${vars.status.toLowerCase()}`);
      qc.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => toast.error('Update failed', err instanceof Error ? err.message : 'Error'),
  });

  const appts = apptsQ.data?.appointments ?? [];
  const pending = appts.filter((a) => a.status === 'PENDING');
  const active = appts.filter((a) => ['CONFIRMED', 'IN_CONSULT'].includes(a.status));
  const completed = appts.filter((a) => a.status === 'COMPLETED');
  const consentedCount = (consentsQ.data?.consents ?? []).filter((c) => !c.revoked_at).length;

  return (
    <div className="space-y-7 w-full">
      <div className="rounded-3xl bg-obsidian-950 text-white p-7 sm:p-9 relative overflow-hidden bg-clinical-grid">
        <div className="absolute -right-24 -top-24 w-80 h-80 bg-teal-500/20 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-teal-300">
              Clinician Command
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-white font-normal mt-1.5">
              {formatDoctorName(user?.fullName)}
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Review incoming booking requests, launch video consultations, chart vitals &amp; labs,
              and issue electronic prescriptions.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/doctor/appointments"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 font-semibold text-sm transition-all"
            >
              <Calendar className="w-4 h-4" />
              All Consultations
            </Link>
            <Link
              to="/doctor/patients"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition-all"
            >
              <Users className="w-4 h-4 text-teal-300" />
              Consented EHRs ({consentedCount})
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Pending Requests</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-3 tabular-nums">{pending.length}</p>
          <p className="text-xs text-slate-500 mt-1">Awaiting accept or reject</p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Active Schedule</span>
            <Video className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-3 tabular-nums">{active.length}</p>
          <p className="text-xs text-slate-500 mt-1">Confirmed or in-consult</p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Completed Visits</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-3 tabular-nums">{completed.length}</p>
          <p className="text-xs text-slate-500 mt-1">All-time consultations</p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Consented Patients</span>
            <Users className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900 mt-3 tabular-nums">{consentedCount}</p>
          <p className="text-xs text-slate-500 mt-1">Active EHR access grants</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Pending Queue */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Pending Appointment Requests</h2>
            <span className="badge-yellow">{pending.length} pending</span>
          </div>
          {apptsQ.isLoading ? (
            <p className="text-slate-400 text-sm py-6">Loading…</p>
          ) : pending.length === 0 ? (
            <p className="text-slate-400 text-sm py-8 text-center">No pending requests. All caught up.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.map((a) => (
                <li key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{a.patient?.display_name ?? 'Patient'}</p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">{formatDateTime(a.slot_start)}</p>
                    <p className="text-sm text-slate-600 mt-1">{a.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      className="btn-primary text-xs py-1.5 px-3"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: a.id, status: 'CONFIRMED' })}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn-danger text-xs py-1.5 px-3"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: a.id, status: 'REJECTED' })}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Ready Consultations */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Ready for Consultation</h2>
            <Link to="/doctor/appointments" className="text-xs font-semibold text-primary-700 hover:underline">
              Full schedule →
            </Link>
          </div>
          {active.length === 0 ? (
            <p className="text-slate-400 text-sm py-8 text-center">No confirmed consultations scheduled.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {active.map((a) => (
                <li key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{a.patient?.display_name ?? 'Patient'}</p>
                      <span className={appointmentBadge(a.status)}>{a.status}</span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">{formatDateTime(a.slot_start)}</p>
                    <p className="text-sm text-slate-600 mt-1">{a.reason}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary text-xs py-2 px-3.5 shrink-0"
                    onClick={() => {
                      if (a.status === 'CONFIRMED') {
                        setStatus.mutate({ id: a.id, status: 'IN_CONSULT' });
                      }
                      setActiveCall(a);
                    }}
                  >
                    <Video className="w-3.5 h-3.5" />
                    {a.status === 'IN_CONSULT' ? 'Rejoin Video' : 'Start Video'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {activeCall && (
        <TeleconsultRoom
          appointmentId={activeCall.id}
          meetingId={activeCall.meeting_id}
          peerName={activeCall.patient?.display_name ?? 'Patient'}
          peerRole="Patient"
          reason={activeCall.reason}
          slotStart={activeCall.slot_start}
          status={activeCall.status}
          canComplete
          onComplete={() => {
            setStatus.mutate({ id: activeCall.id, status: 'COMPLETED' });
            setActiveCall(null);
          }}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
