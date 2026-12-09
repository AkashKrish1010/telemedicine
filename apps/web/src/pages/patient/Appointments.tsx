import { FormEvent, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Search, Stethoscope, Video, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { bookAppointmentSchema } from '@telemed/schemas';
import { appointmentBadge, formatDateTime, formatDoctorName } from '@/lib/format';
import { toast } from '@/store/toast';
import { TeleconsultRoom } from '@/components/TeleconsultRoom';

type Doctor = {
  id: string;
  specialization: string;
  years_experience: number;
  consult_fee: number;
  bio: string;
  profiles: { display_name: string; email: string } | { display_name: string; email: string }[] | null;
};

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  meeting_id?: string;
  doctor?: { display_name?: string };
};

function doctorDisplay(d: Doctor) {
  const p = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
  return formatDoctorName(p?.display_name);
}

/** Generates next 5 days of 30-minute slots grouped by date label. */
function buildDaySlots(): { dayLabel: string; slots: { iso: string; timeLabel: string }[] }[] {
  const days: { dayLabel: string; slots: { iso: string; timeLabel: string }[] }[] = [];
  const now = new Date();
  for (let day = 1; day <= 5; day++) {
    const d = new Date(now);
    d.setDate(now.getDate() + day);
    const dayLabel = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const slots: { iso: string; timeLabel: string }[] = [];
    for (let hour = 9; hour < 17; hour++) {
      for (const minute of [0, 30]) {
        const s = new Date(d);
        s.setHours(hour, minute, 0, 0);
        slots.push({
          iso: s.toISOString(),
          timeLabel: s.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
        });
      }
    }
    days.push({ dayLabel, slots });
  }
  return days;
}

export default function PatientAppointments() {
  const queryClient = useQueryClient();
  const [specialty, setSpecialty] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<Appointment | null>(null);

  const dayGroups = useMemo(() => buildDaySlots(), []);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  const doctorsQ = useQuery({
    queryKey: ['doctors'],
    queryFn: () => api.get<{ doctors: Doctor[] }>('/doctors'),
  });

  const bookedQ = useQuery({
    queryKey: ['booked-slots', selectedDoctor?.id],
    queryFn: () => api.get<{ bookedSlots: string[] }>(`/doctors/${selectedDoctor!.id}/booked-slots`),
    enabled: !!selectedDoctor?.id,
  });

  const apptsQ = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const book = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ appointment: unknown }>('/appointments', payload),
    onSuccess: () => {
      toast.success('Appointment requested', 'Waiting for doctor confirmation.');
      setSelectedDoctor(null);
      setSlot('');
      setReason('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['booked-slots'] });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Booking failed';
      setFormError(msg);
      toast.error('Booking failed', msg);
    },
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api.put(`/appointments/${id}`, { status: 'CANCELLED' }),
    onSuccess: () => {
      toast.info('Appointment cancelled');
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['booked-slots'] });
    },
    onError: (err) => toast.error('Could not cancel', err instanceof Error ? err.message : 'Error'),
  });

  const filteredDoctors = (doctorsQ.data?.doctors ?? []).filter((d) => {
    const q = specialty.trim().toLowerCase();
    if (!q) return true;
    return (
      d.specialization.toLowerCase().includes(q) ||
      doctorDisplay(d).toLowerCase().includes(q)
    );
  });

  const bookedSet = new Set(
    (bookedQ.data?.bookedSlots ?? []).map((iso) => new Date(iso).getTime()),
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    const parsed = bookAppointmentSchema.safeParse({
      doctorId: selectedDoctor.id,
      slotStart: slot,
      reason,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please pick a slot and describe your reason');
      return;
    }
    book.mutate(parsed.data);
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Appointments</h1>
          <p className="text-sm text-slate-500 mt-1">
            Find an approved specialist, inspect live slot availability, and join video consults.
          </p>
        </div>
      </div>

      {selectedDoctor ? (
        <div className="card space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <span className="badge-teal">{selectedDoctor.specialization}</span>
              <h2 className="text-xl font-bold text-slate-900 mt-2">
                Book with {doctorDisplay(selectedDoctor)}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {selectedDoctor.years_experience} years experience · ₹{selectedDoctor.consult_fee} per 30-min visit
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setSelectedDoctor(null);
                setSlot('');
                setFormError(null);
              }}
            >
              ← Back to doctors
            </button>
          </div>

          <form className="space-y-5" onSubmit={submit}>
            <div>
              <label className="label">1. Select day &amp; time slot</label>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {dayGroups.map((dg, idx) => (
                  <button
                    key={dg.dayLabel}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                      selectedDayIdx === idx
                        ? 'bg-obsidian-900 text-white border-obsidian-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-primary-300'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5 inline mr-1.5" />
                    {dg.dayLabel}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                {dayGroups[selectedDayIdx].slots.map((s) => {
                  const isBooked = bookedSet.has(new Date(s.iso).getTime());
                  const isSelected = slot === s.iso;
                  return (
                    <button
                      key={s.iso}
                      type="button"
                      disabled={isBooked}
                      onClick={() => {
                        setSlot(s.iso);
                        setFormError(null);
                      }}
                      className={`px-2.5 py-2 rounded-xl text-xs font-mono font-medium border transition-all flex items-center justify-center gap-1 ${
                        isBooked
                          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                          : isSelected
                            ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-primary-400 hover:bg-primary-50/50'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {s.timeLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="reason">
                2. Reason for visit
              </label>
              <input
                id="reason"
                className="input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Follow-up on blood pressure and medication dosage"
                required
              />
            </div>

            {formError && (
              <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5" role="alert">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button type="submit" className="btn-primary px-6" disabled={book.isPending || !slot}>
                {book.isPending ? 'Confirming slot…' : `Confirm booking · ₹${selectedDoctor.consult_fee}`}
              </button>
              {slot && (
                <span className="text-xs font-mono text-slate-500">
                  Selected: {formatDateTime(slot)}
                </span>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="card space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Find a specialist</h2>
              <p className="text-xs text-slate-500">All listed clinicians are administrator-verified.</p>
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="specialty"
                className="input pl-10"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Search doctor or specialty…"
              />
            </div>
          </div>

          {doctorsQ.isLoading ? (
            <p className="text-slate-400 text-sm py-6">Loading doctors…</p>
          ) : filteredDoctors.length === 0 ? (
            <p className="text-slate-500 text-sm py-6 text-center">
              No approved doctors match &ldquo;{specialty}&rdquo;.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredDoctors.map((d) => (
                <div
                  key={d.id}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/50 hover:bg-white hover:border-primary-300 p-5 flex flex-col justify-between transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                          <Stethoscope className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{doctorDisplay(d)}</p>
                          <p className="text-xs font-medium text-primary-700">{d.specialization}</p>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-slate-900">₹{d.consult_fee}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-3">{d.years_experience} yrs clinical experience</p>
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2 leading-relaxed">{d.bio}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary w-full mt-5"
                    onClick={() => {
                      setSelectedDoctor(d);
                      setSlot('');
                      setFormError(null);
                    }}
                  >
                    Check slots &amp; book
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Appointments table */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">My consultations</h2>
          <span className="text-xs font-mono text-slate-400">
            {(apptsQ.data?.appointments ?? []).length} total
          </span>
        </div>

        {apptsQ.isLoading ? (
          <p className="text-slate-400 text-sm py-6">Loading…</p>
        ) : (apptsQ.data?.appointments ?? []).length === 0 ? (
          <p className="text-slate-500 text-sm py-8 text-center">You have no appointments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-mono uppercase tracking-wider text-slate-400 border-b border-slate-200">
                  <th className="py-3 pr-4">Doctor</th>
                  <th className="py-3 pr-4">Scheduled Time</th>
                  <th className="py-3 pr-4">Reason</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(apptsQ.data?.appointments ?? []).map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 font-semibold text-slate-900">
                      {formatDoctorName(a.doctor?.display_name)}
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(a.slot_start)}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600">{a.reason}</td>
                    <td className="py-3.5 pr-4">
                      <span className={appointmentBadge(a.status)}>{a.status}</span>
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {['CONFIRMED', 'IN_CONSULT'].includes(a.status) && (
                          <button
                            type="button"
                            className="btn-primary text-xs py-1.5 px-3"
                            onClick={() => setActiveCall(a)}
                          >
                            <Video className="w-3.5 h-3.5" />
                            Join Video
                          </button>
                        )}
                        {['PENDING', 'CONFIRMED'].includes(a.status) && (
                          <button
                            type="button"
                            className="btn-danger text-xs py-1.5 px-3"
                            onClick={() => cancel.mutate(a.id)}
                            disabled={cancel.isPending}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
