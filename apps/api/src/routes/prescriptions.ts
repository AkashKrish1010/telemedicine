import { Router, type Request, type Response } from 'express';
import { prescriptionSchema } from '@telemed/schemas';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, forbidden, parseBody } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { hasActiveConsent } from './consents.js';
import { buildPrescriptionPdf } from '../lib/pdf.js';

export const prescriptionsRouter = Router();

prescriptionsRouter.use(requireAuth);

/** GET /api/prescriptions — role-filtered list */
prescriptionsRouter.get('/', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    let query = supabase.from('prescriptions').select(`
      id, appointment_id, patient_id, doctor_id, diagnosis, drugs, notes, issued_at, pdf_url,
      doctor:profiles!prescriptions_doctor_id_fkey(id, display_name),
      patient:profiles!prescriptions_patient_id_fkey(id, display_name)
    `);
    if (user.role === 'patient') query = query.eq('patient_id', user.id);
    else if (user.role === 'doctor') query = query.eq('doctor_id', user.id);

    const { data, error } = await query.order('issued_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ prescriptions: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/prescriptions/:id — single (access-checked) */
prescriptionsRouter.get('/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('prescriptions')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Prescription not found');

    const user = req.user!;
    if (user.role !== 'admin' && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json({ prescription: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/prescriptions — doctor issues */
prescriptionsRouter.post('/', requireRole('doctor'), async (req, res) => {
  try {
    const body = parseBody(res, prescriptionSchema, req.body);
    if (!body) return;

    const supabase = getSupabaseAdmin();

    // Verify the appointment belongs to this doctor, is COMPLETED, and consent is active
    const { data: appt } = await supabase
      .from('appointments')
      .select('id, doctor_id, patient_id, status')
      .eq('id', body.appointmentId)
      .single();
    if (!appt) return notFound(res, 'Appointment not found');
    if (appt.doctor_id !== req.user!.id) return forbidden(res, 'Not your appointment');
    if (appt.status !== 'COMPLETED' && appt.status !== 'IN_CONSULT') {
      return forbidden(res, 'Prescriptions can only be issued for completed consultations');
    }
    if (appt.patient_id !== body.patientId) return forbidden(res, 'Patient mismatch');

    if (!(await hasActiveConsent(req.user!.id, body.patientId))) {
      return forbidden(res, 'Active patient consent is required');
    }

    const { data: rx, error } = await supabase
      .from('prescriptions')
      .insert({
        appointment_id: body.appointmentId,
        doctor_id: req.user!.id,
        patient_id: body.patientId,
        diagnosis: body.diagnosis,
        drugs: body.drugs,
        notes: body.notes,
      })
      .select()
      .single();
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'PRESCRIPTION_ISSUED',
      resourceType: 'prescription',
      resourceId: rx.id,
      metadata: { patientId: body.patientId, drugCount: body.drugs.length },
    });

    res.status(201).json({ prescription: rx });
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/prescriptions/:id/pdf — download PDF (access-checked) */
prescriptionsRouter.get('/:id/pdf', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: rx, error } = await supabase
      .from('prescriptions')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error || !rx) return notFound(res, 'Prescription not found');

    const user = req.user!;
    if (user.role !== 'admin' && rx.patient_id !== user.id && rx.doctor_id !== user.id) {
      return forbidden(res);
    }

    // Fetch display names for the PDF
    const [doctor, patient] = await Promise.all([
      supabase.from('profiles').select('display_name').eq('id', rx.doctor_id).single(),
      supabase.from('patients').select('id, profiles(display_name)').eq('id', rx.patient_id).single(),
    ]);

    const pdfBuffer = await buildPrescriptionPdf({
      id: rx.id,
      issuedAt: rx.issued_at,
      diagnosis: rx.diagnosis,
      drugs: (rx.drugs as { drugName: string; dosage: string; frequency: string; durationDays: number; instructions?: string }[]) ?? [],
      notes: rx.notes ?? '',
      doctorName: doctor.data?.display_name ?? 'Unknown doctor',
      patientName: (() => {
        const prof = patient.data?.profiles as { display_name?: string } | { display_name?: string }[] | null | undefined;
        return (Array.isArray(prof) ? prof[0]?.display_name : prof?.display_name) ?? 'Unknown patient';
      })(),
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="prescription-${rx.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    serverError(res, err);
  }
});
