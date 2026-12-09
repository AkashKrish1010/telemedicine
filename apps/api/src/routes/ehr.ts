import { Router, type Request, type Response } from 'express';
import {
  vitalsSchema,
  conditionSchema,
  allergySchema,
  labResultSchema,
  medicationSchema,
} from '@telemed/schemas';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, forbidden, badRequest, parseBody } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { hasActiveConsent } from './consents.js';

export const ehrRouter = Router();

ehrRouter.use(requireAuth);

/** Central access check: patient reads own; doctor needs active consent; admin reads all. */
async function canReadEHR(viewer: { id: string; role: string }, patientId: string) {
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'patient') return viewer.id === patientId;
  if (viewer.role === 'doctor') return hasActiveConsent(viewer.id, patientId);
  return false;
}

/** GET /api/ehr/:patientId — full record */
ehrRouter.get('/:patientId', async (req: Request, res: Response) => {
  try {
    const patientId = req.params.patientId;
    const user = req.user!;

    if (!(await canReadEHR(user, patientId))) {
      await writeAudit({
        userId: user.id,
        role: user.role,
        action: 'EHR_READ',
        resourceType: 'patient_ehr',
        resourceId: patientId,
        metadata: { allowed: false },
      });
      return forbidden(res, 'You do not have consent to view this patient record');
    }

    const supabase = getSupabaseAdmin();

    const [profile, vitals, conditions, allergies, labs, meds, records] = await Promise.all([
      supabase
        .from('patients')
        .select('id, date_of_birth, gender, blood_type, profiles(display_name, email)')
        .eq('id', patientId)
        .single(),
      supabase.from('vitals').select('*').eq('patient_id', patientId).order('recorded_at', { ascending: false }),
      supabase.from('conditions').select('*').eq('patient_id', patientId).order('onset_date', { ascending: false }),
      supabase.from('allergies').select('*').eq('patient_id', patientId),
      supabase.from('lab_results').select('*').eq('patient_id', patientId).order('collected_at', { ascending: false }),
      supabase.from('medications').select('*').eq('patient_id', patientId).order('start_date', { ascending: false }),
      supabase.from('ehr_records').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }),
    ]);

    if (profile.error || !profile.data) return notFound(res, 'Patient not found');

    await writeAudit({
      userId: user.id,
      role: user.role,
      action: 'EHR_READ',
      resourceType: 'patient_ehr',
      resourceId: patientId,
      metadata: { allowed: true },
    });

    res.json({
      patient: profile.data,
      vitals: vitals.data ?? [],
      conditions: conditions.data ?? [],
      allergies: allergies.data ?? [],
      labResults: labs.data ?? [],
      medications: meds.data ?? [],
      clinicalNotes: records.data ?? [],
    });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/vitals — doctor writes vitals (append-only) */
ehrRouter.post('/:patientId/vitals', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const body = parseBody(res, vitalsSchema, { ...req.body, patientId });
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('vitals').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      weight_kg: body.weightKg,
      height_cm: body.heightCm,
      bp_systolic: body.bpSystolic,
      bp_diastolic: body.bpDiastolic,
      pulse: body.pulse,
      temp_c: body.tempC,
      spo2: body.spo2,
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'vitals',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Vitals recorded' });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/conditions */
ehrRouter.post('/:patientId/conditions', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const body = parseBody(res, conditionSchema, { ...req.body, patientId });
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('conditions').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      code: body.code,
      description: body.description,
      clinical_status: body.clinicalStatus,
      onset_date: body.onsetDate,
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'condition',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Condition recorded' });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/allergies */
ehrRouter.post('/:patientId/allergies', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const body = parseBody(res, allergySchema, { ...req.body, patientId });
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('allergies').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      substance: body.substance,
      reaction: body.reaction,
      severity: body.severity,
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'allergy',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Allergy recorded' });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/labs */
ehrRouter.post('/:patientId/labs', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const body = parseBody(res, labResultSchema, { ...req.body, patientId });
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('lab_results').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      test_name: body.testName,
      result_value: body.resultValue,
      unit: body.unit,
      reference_range: body.referenceRange,
      collected_at: body.collectedAt ?? new Date().toISOString(),
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'lab_result',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Lab result recorded' });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/medications */
ehrRouter.post('/:patientId/medications', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const body = parseBody(res, medicationSchema, { ...req.body, patientId });
    if (!body) return;

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('medications').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      drug_name: body.drugName,
      dosage: body.dosage,
      frequency: body.frequency,
      start_date: body.startDate,
      end_date: body.endDate,
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'medication',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Medication recorded' });
  } catch (err) {
    serverError(res, err);
  }
});

/** POST /api/ehr/:patientId/notes — doctor clinical note (stored in ehr_records) */
ehrRouter.post('/:patientId/notes', requireRole('doctor'), async (req, res) => {
  try {
    const patientId = req.params.patientId;
    if (!(await hasActiveConsent(req.user!.id, patientId))) {
      return forbidden(res, 'You need active consent to write to this patient record');
    }
    const note = req.body?.note;
    const appointmentId = req.body?.appointmentId;
    if (typeof note !== 'string' || note.trim().length < 3) {
      return badRequest(res, 'note must be at least 3 characters');
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('ehr_records').insert({
      patient_id: patientId,
      doctor_id: req.user!.id,
      record_type: 'clinical_note',
      payload: { note: note.trim(), appointmentId: appointmentId ?? null },
    });
    if (error) return serverError(res, error);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'EHR_WRITE',
      resourceType: 'clinical_note',
      resourceId: patientId,
    });
    res.status(201).json({ message: 'Note recorded' });
  } catch (err) {
    serverError(res, err);
  }
});
