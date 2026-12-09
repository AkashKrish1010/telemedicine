import { Router, type Request, type Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, badRequest, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { bookAppointmentSchema } from '@telemed/schemas';
import { parseBody } from '../lib/http.js';
import { randomUUID } from 'crypto';

export const appointmentsRouter = Router();

// All appointment endpoints require auth
appointmentsRouter.use(requireAuth);

/** GET /api/appointments — list (filtered by role) */
appointmentsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    let query = supabase.from('appointments').select(`
      id, slot_start, duration_minutes, status, reason, meeting_id, created_at,
      patient:profiles!appointments_patient_id_fkey(id, display_name, email),
      doctor:profiles!appointments_doctor_id_fkey(id, display_name, email)
    `);

    if (user.role === 'patient') query = query.eq('patient_id', user.id);
    else if (user.role === 'doctor') query = query.eq('doctor_id', user.id);
    // admin sees all

    const { data, error } = await query.order('slot_start', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ appointments: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/appointments/:id */
appointmentsRouter.get('/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select(`
        id, slot_start, duration_minutes, status, reason, meeting_id, created_at,
        patient_id, doctor_id,
        patient:profiles!appointments_patient_id_fkey(id, display_name, email),
        doctor:profiles!appointments_doctor_id_fkey(id, display_name, email)
      `)
      .eq('id', req.params.id)
      .single();

    if (error || !data) return notFound(res, 'Appointment not found');

    const user = req.user!;
    const isOwner =
      user.role === 'admin' ||
      data.patient_id === user.id ||
      data.doctor_id === user.id;
    if (!isOwner) return forbidden(res);

    res.json({ appointment: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/appointments — patient books */
appointmentsRouter.post('/', requireRole('patient'), async (req, res) => {
  try {
    const body = parseBody(res, bookAppointmentSchema, req.body);
    if (!body) return;

    const supabase = getSupabaseAdmin();

    // Check doctor exists and is approved
    const { data: doctor } = await supabase
      .from('doctors')
      .select('id, approval_status')
      .eq('id', body.doctorId)
      .single();
    if (!doctor || doctor.approval_status !== 'APPROVED') {
      return badRequest(res, 'Doctor not found or not available');
    }

    // Double-booking check: same doctor, same start time, not cancelled/rejected
    const { data: clash } = await supabase
      .from('appointments')
      .select('id')
      .eq('doctor_id', body.doctorId)
      .eq('slot_start', body.slotStart)
      .not('status', 'in', '("CANCELLED","REJECTED")')
      .maybeSingle();
    if (clash) return badRequest(res, 'That time slot is no longer available');

    const { data: appt, error } = await supabase
      .from('appointments')
      .insert({
        patient_id: req.user!.id,
        doctor_id: body.doctorId,
        slot_start: body.slotStart,
        duration_minutes: 30,
        status: 'PENDING',
        reason: body.reason,
        meeting_id: randomUUID(),
      })
      .select()
      .single();

    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'APPOINTMENT_BOOKED',
      resourceType: 'appointment',
      resourceId: appt.id,
      metadata: { doctorId: body.doctorId, slot: body.slotStart },
    });

    res.status(201).json({ appointment: appt });
  } catch (err) {
    serverError(res, err);
  }
});

/** PUT /api/appointments/:id — update status */
appointmentsRouter.put('/:id', async (req, res) => {
  try {
    const { status } = req.body ?? {};
    const allowedStatuses = ['CONFIRMED', 'IN_CONSULT', 'COMPLETED', 'CANCELLED', 'REJECTED'];
    if (!allowedStatuses.includes(status)) {
      return badRequest(res, `status must be one of: ${allowedStatuses.join(', ')}`);
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchErr } = await supabase
      .from('appointments')
      .select('id, patient_id, doctor_id, status')
      .eq('id', req.params.id)
      .single();
    if (fetchErr || !existing) return notFound(res, 'Appointment not found');

    const user = req.user!;

    // Guard transitions per role
    if (user.role === 'patient') {
      if (existing.patient_id !== user.id) return forbidden(res);
      if (status !== 'CANCELLED') return forbidden(res, 'Patients may only cancel appointments');
    } else if (user.role === 'doctor') {
      if (existing.doctor_id !== user.id) return forbidden(res);
      if (!['CONFIRMED', 'REJECTED', 'IN_CONSULT', 'COMPLETED'].includes(status)) {
        return forbidden(res, 'Doctors may only confirm, reject, start, or complete consultations');
      }
    }
    // admin may set any status

    const { error } = await supabase
      .from('appointments')
      .update({ status })
      .eq('id', req.params.id);
    if (error) return serverError(res, error);

    // Auto-create invoice on completion
    if (status === 'COMPLETED') {
      const { data: doctor } = await supabase
        .from('doctors')
        .select('consult_fee')
        .eq('id', existing.doctor_id)
        .single();
      await supabase.from('invoices').upsert(
        {
          appointment_id: existing.id,
          patient_id: existing.patient_id,
          amount: doctor?.consult_fee ?? 500,
          status: 'UNPAID',
        },
        { onConflict: 'appointment_id' },
      );
    }

    await writeAudit({
      userId: user.id,
      role: user.role,
      action: 'APPOINTMENT_STATUS_CHANGED',
      resourceType: 'appointment',
      resourceId: existing.id,
      metadata: { from: existing.status, to: status },
    });

    res.json({ message: `Appointment ${status.toLowerCase()}` });
  } catch (err) {
    serverError(res, err);
  }
});
