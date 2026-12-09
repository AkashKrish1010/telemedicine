import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Calendar,
  CreditCard,
  FileText,
  HeartPulse,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { appointmentBadge, formatDateTime, formatDoctorName } from '@/lib/format';
import { TeleconsultRoom } from '@/components/TeleconsultRoom';

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  meeting_id?: string;
  doctor?: { display_name?: string };
};

export default function PatientDashboard() {
  const user = useAuthStore((s) => s.user);
  const [activeCall, setActiveCall] = useState<Appointment | null>(null);

  const apptsQ = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });
  const ehrQ = useQuery({
    queryKey: ['ehr', user?.id],
    queryFn: () => api.get<any>(`/ehr/${user?.id}`),
    enabled: !!user?.id,
  });
  const rxQ = useQuery({
    queryKey: ['prescriptions'],
    queryFn: () => api.get<{ prescriptions: unknown[] }>('/prescriptions'),
  });
  const invQ = useQuery({
    queryKey: ['invoices'],
    queryFn: () => api.get<{ invoices: { status: string; amount: number }[] }>('/payments/invoices'),
  });

  const appts = apptsQ.data?.appointments ?? [];
  const upcoming = appts.filter((a) => ['PENDING', 'CONFIRMED', 'IN_CONSULT'].includes(a.status));
  const latestVital = ehrQ.data?.vitals?.[0];
  const unpaid = (invQ.data?.invoices ?? []).filter((i) => i.status === 'UNPAID');
  const unpaidTotal = unpaid.reduce((s, i) => s + (i.amount ?? 0), 0);

  return (
    <div className="space-y-7 w-full">
      {/* Hero greeting banner */}
      <div className="rounded-3xl bg-obsidian-950 text-white p-7 sm:p-9 relative overflow-hidden bg-clinical-grid">
        <div className="absolute -right-24 -top-24 w-80 h-80 bg-teal-500/20 blur-3xl rounded-full pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-teal-300">
              Patient Health Command
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-white font-normal mt-1.5">
              Good day, <span className="italic text-teal-300">{user?.fullName?.split(' ')[0] ?? 'there'}</span>
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-xl">
              Review upcoming consultations, join live video sessions, inspect your HL7 FHIR R4
              record, and control which doctors hold active consent.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/patient/appointments"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-obsidian-950 font-semibold text-sm transition-all"
            >
              <Calendar className="w-4 h-4" />
              Book Consultation
            </Link>
            <Link
              to="/patient/ehr"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition-all"
            >
              <HeartPulse className="w-4 h-4 text-teal-300" />
              Open EHR &amp; FHIR
            </Link>
          </div>
        </div>
      </div>

      {/* 4-column full-width KPI strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Upcoming Visits</span>
            <Calendar className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3 tabular-nums">{upcoming.length}</p>
          <p className="text-xs text-slate-500 mt-1">
            {upcoming.filter((u) => u.status === 'CONFIRMED' || u.status === 'IN_CONSULT').length} ready to join
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Latest Blood Pressure</span>
            <Activity className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3 font-mono tabular-nums">
            {latestVital?.bp_systolic ? `${latestVital.bp_systolic}/${latestVital.bp_diastolic}` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {latestVital?.spo2 ? `SpO₂ ${latestVital.spo2}% · Pulse ${latestVital.pulse ?? '—'} bpm` : 'No vitals recorded yet'}
          </p>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Prescriptions</span>
            <FileText className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3 tabular-nums">
            {rxQ.data?.prescriptions?.length ?? 0}
          </p>
          <Link to="/patient/prescriptions" className="text-xs text-primary-700 font-semibold mt-1 inline-flex items-center gap-1">
            Download PDFs <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="card-hover">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-slate-400">Outstanding Billing</span>
            <CreditCard className="w-4 h-4 text-primary-600" />
          </div>
          <p className="text-3xl font-bold text-slate-900 mt-3 font-mono tabular-nums">₹{unpaidTotal}</p>
          <Link to="/patient/billing" className="text-xs text-primary-700 font-semibold mt-1 inline-flex items-center gap-1">
            {unpaid.length > 0 ? `${unpaid.length} unpaid invoice(s)` : 'All invoices settled'}
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Main 12-column workspace */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="card xl:col-span-8">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Upcoming consultations</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Confirmed and active consultations include one-click video access.
              </p>
            </div>
            <Link to="/patient/appointments" className="btn-secondary text-xs py-1.5 px-3">
              Manage all
            </Link>
          </div>

          {apptsQ.isLoading ? (
            <p className="text-sm text-slate-400 py-8 text-center">Loading your schedule…</p>
          ) : upcoming.length === 0 ? (
            <div className="text-center py-12 rounded-2xl bg-slate-50 border border-dashed border-slate-200">
              <p className="text-slate-600 font-medium">No upcoming appointments.</p>
              <p className="text-xs text-slate-400 mt-1">Browse approved doctors to reserve a slot.</p>
              <Link to="/patient/appointments" className="btn-primary mt-4">
                Book an appointment
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcoming.slice(0, 6).map((a) => (
                <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <p className="font-semibold text-slate-900">
                        {formatDoctorName(a.doctor?.display_name)}
                      </p>
                      <span className={appointmentBadge(a.status)}>{a.status}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      <span className="font-mono text-xs text-slate-600">{formatDateTime(a.slot_start)}</span>
                      {' · '}
                      {a.reason}
                    </p>
                  </div>
                  {['CONFIRMED', 'IN_CONSULT'].includes(a.status) && (
                    <button
                      type="button"
                      onClick={() => setActiveCall(a)}
                      className="btn-primary text-xs py-2 px-3.5 shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Join Video Room
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-4 space-y-5">
          <div className="card">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">Quick actions</h2>
            <div className="space-y-2.5">
              <Link to="/patient/appointments" className="btn-primary w-full justify-between">
                Book appointment <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/patient/ehr" className="btn-secondary w-full justify-between">
                View health record &amp; FHIR <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/patient/consent" className="btn-secondary w-full justify-between">
                Manage doctor consents <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200/80 p-5">
            <div className="flex items-center gap-2 text-teal-800 font-semibold text-sm">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              Consent-First Architecture
            </div>
            <p className="text-xs text-teal-800/85 mt-2 leading-relaxed">
              Your EHR and HL7 FHIR R4 Bundle remain locked to doctors unless an active consent row
              exists. Revoking consent takes effect immediately across every API endpoint.
            </p>
          </div>
        </div>
      </div>

      {activeCall && (
        <TeleconsultRoom
          appointmentId={activeCall.id}
          meetingId={activeCall.meeting_id}
          peerName={formatDoctorName(activeCall.doctor?.display_name)}
          peerRole="Doctor"
          reason={activeCall.reason}
          slotStart={activeCall.slot_start}
          status={activeCall.status}
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
