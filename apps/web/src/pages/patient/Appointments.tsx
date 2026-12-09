import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { bookAppointmentSchema } from '@telemed/schemas';

type Doctor = {
  id: string;
  specialization: string;
  years_experience: number;
  consult_fee: number;
  bio: string;
  profiles: { display_name: string; email: string } | { display_name: string; email: string }[];
};

type Appointment = {
  id: string;
  slot_start: string;
  status: string;
  reason: string;
  doctor?: { display_name?: string };
};

function doctorName(d: Doctor) {
  const p = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
  return p?.display_name ?? 'Unknown';
}

/** Generates the next 7 days of 30-minute slots between 9:00 and 17:00 local. */
function candidateSlots(): string[] {
  const slots: string[] = [];
  const now = new Date();
  for (let day = 1; day <= 7; day++) {
    const d = new Date(now);
    d.setDate(now.getDate() + day);
    for (let hour = 9; hour < 17; hour++) {
      for (const minute of [0, 30]) {
        const s = new Date(d);
        s.setHours(hour, minute, 0, 0);
        slots.push(s.toISOString());
      }
    }
  }
  return slots;
}

export default function PatientAppointments() {
  const queryClient = useQueryClient();
  const [specialty, setSpecialty] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const doctorsQ = useQuery({
    queryKey: ['doctors', specialty],
    queryFn: () =>
      api.get<{ doctors: Doctor[] }>(
        `/doctors${specialty ? `?specialty=${encodeURIComponent(specialty)}` : ''}`,
      ),
  });

  const apptsQ = useQuery({
    queryKey: ['appointments'],
    queryFn: () => api.get<{ appointments: Appointment[] }>('/appointments'),
  });

  const book = useMutation({
    mutationFn: async (payload: unknown) =>
      api.post<{ appointment: unknown }>('/appointments', payload),
    onSuccess: () => {
      setSelectedDoctor(null);
      setSlot('');
      setReason('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
    onError: (err) => setFormError(err instanceof Error ? err.message : 'Booking failed'),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => api.put(`/appointments/${id}`, { status: 'CANCELLED' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['appointments'] }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    const parsed = bookAppointmentSchema.safeParse({
      doctorId: selectedDoctor.id,
      slotStart: slot,
      reason,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid booking');
      return;
    }
    book.mutate(parsed.data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Appointments</h1>
        <p className="text-slate-500 text-sm mt-1">Find a doctor and book a consultation slot.</p>
      </div>

      {selectedDoctor ? (
        <div className="card">
          <div className="flex justify-between items-center">
            <h2 className="text-lg">Book with Dr. {doctorName(selectedDoctor)}</h2>
            <button className="btn-secondary" onClick={() => setSelectedDoctor(null)}>Back to doctors</button>
          </div>
          <form className="mt-4 space-y-4" onSubmit={submit}>
            <div>
              <label className="label" htmlFor="slot">Select a slot (next 7 days)</label>
              <select id="slot" className="input" value={slot} onChange={(e) => setSlot(e.target.value)} required>
                <option value="">Choose a date and time…</option>
                {candidateSlots().map((s) => (
                  <option key={s} value={s}>{new Date(s).toLocaleString()}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="reason">Reason for visit</label>
              <input
                id="reason"
                className="input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. follow-up on blood pressure"
                required
              />
            </div>
            {formError && <p className="text-sm text-red-600" role="alert">{formError}</p>}
            <button className="btn-primary" disabled={book.isPending}>
              {book.isPending ? 'Booking…' : `Book for ₹${selectedDoctor.consult_fee}`}
            </button>
          </form>
        </div>
      ) : (
        <div className="card">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-end mb-4">
            <div className="flex-1">
              <label className="label" htmlFor="specialty">Filter by specialization</label>
              <input
                id="specialty"
                className="input"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Cardiology"
              />
            </div>
          </div>
          {doctorsQ.isLoading ? (
            <p className="text-slate-400 text-sm">Loading doctors…</p>
          ) : (doctorsQ.data?.doctors ?? []).length === 0 ? (
            <p className="text-slate-500 text-sm py-4">No approved doctors match. Try clearing the filter.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(doctorsQ.data?.doctors ?? []).map((d) => (
                <div key={d.id} className="border border-slate-200 rounded-lg p-4 flex flex-col">
                  <p className="font-medium text-slate-800">Dr. {doctorName(d)}</p>
                  <p className="text-sm text-primary-700">{d.specialization}</p>
                  <p className="text-xs text-slate-500 mt-1">{d.years_experience} yrs experience</p>
                  <p className="text-sm text-slate-600 mt-2 line-clamp-2">{d.bio}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-semibold">₹{d.consult_fee}</span>
                    <button className="btn-primary" onClick={() => setSelectedDoctor(d)}>Book</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h2 className="text-lg mb-3">My appointments</h2>
        {apptsQ.isLoading ? (
          <p className="text-slate-400 text-sm">Loading…</p>
        ) : (apptsQ.data?.appointments ?? []).length === 0 ? (
          <p className="text-slate-500 text-sm py-4">You have no appointments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2">Doctor</th>
                  <th className="py-2">When</th>
                  <th className="py-2">Reason</th>
                  <th className="py-2">Status</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody>
                {(apptsQ.data?.appointments ?? []).map((a) => (
                  <tr key={a.id} className="border-b border-slate-50">
                    <td className="py-2 font-medium">Dr. {a.doctor?.display_name ?? '—'}</td>
                    <td className="py-2">{new Date(a.slot_start).toLocaleString()}</td>
                    <td className="py-2 text-slate-600">{a.reason}</td>
                    <td className="py-2">
                      <span className={
                        a.status === 'PENDING' ? 'badge-yellow'
                        : a.status === 'CONFIRMED' ? 'badge-green'
                        : a.status === 'COMPLETED' ? 'badge-blue'
                        : 'badge-gray'
                      }>{a.status}</span>
                    </td>
                    <td className="py-2 text-right">
                      {['PENDING', 'CONFIRMED'].includes(a.status) && (
                        <button
                          className="btn-danger text-xs px-2 py-1"
                          onClick={() => cancel.mutate(a.id)}
                          disabled={cancel.isPending}
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
