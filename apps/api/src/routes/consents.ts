import { Router, type Request, type Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { serverError, notFound, badRequest, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { parseBody } from '../lib/http.js';
import { grantConsentSchema } from '@telemed/schemas';
import type { PostgrestSingleResponse } from '@supabase/supabase-js';

export const consentsRouter = Router();

consentsRouter.use(requireAuth);

/** GET /api/consents — patient's own consents (doctor sees consents granted to them) */
consentsRouter.get('/', async (req: Request, res: Response) => {
  try {
    const supabase = getSupabaseAdmin();
    const user = req.user!;
    let query = supabase
      .from('consents')
      .select(`
        id, patient_id, doctor_id, scope, granted_at, revoked_at,
        doctor:profiles!consents_doctor_id_fkey(id, display_name, email),
        patient:profiles!consents_patient_id_fkey(id, display_name, email)
      `);
    if (user.role === 'patient') query = query.eq('patient_id', user.id);
    else if (user.role === 'doctor') query = query.eq('doctor_id', user.id);

    const { data, error } = await query.order('granted_at', { ascending: false });
    if (error) return serverError(res, error);
    res.json({ consents: data });
  } catch (err) {
    serverError(res, err);
  }
});

/** Shared helper: does doctor D have active consent from patient P? */
export async function hasActiveConsent(doctorId: string, patientId: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('consents')
    .select('id')
    .eq('doctor_id', doctorId)
    .eq('patient_id', patientId)
    .is('revoked_at', null)
    .maybeSingle();
  return !!data;
}

/** POST /api/consents — patient grants */
consentsRouter.post('/', requireRole('patient'), async (req, res) => {
  try {
    const body = parseBody(res, grantConsentSchema, req.body);
    if (!body) return;

    const supabase = getSupabaseAdmin();
    // Doctor must exist and be approved
    const { data: doctor } = await supabase
      .from('doctors')
      .select('id, approval_status')
      .eq('id', body.doctorId)
      .single();
    if (!doctor || doctor.approval_status !== 'APPROVED') {
      return badRequest(res, 'Doctor not found or not approved');
    }

    // Upsert: re-granting a revoked consent re-activates it
    const { data: existing } = await supabase
      .from('consents')
      .select('id, revoked_at')
      .eq('patient_id', req.user!.id)
      .eq('doctor_id', body.doctorId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('consents')
        .update({ revoked_at: null, scope: body.scope, granted_at: new Date().toISOString() })
        .eq('id', existing.id);
    } else {
      await supabase.from('consents').insert({
        patient_id: req.user!.id,
        doctor_id: body.doctorId,
        scope: body.scope,
      });
    }

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'CONSENT_GRANTED',
      resourceType: 'consent',
      resourceId: existing?.id ?? null,
      metadata: { doctorId: body.doctorId, scope: body.scope },
    });

    res.status(201).json({ message: 'Consent granted' });
  } catch (err) {
    serverError(res, err);
  }
});

/** DELETE /api/consents/:id — patient revokes own consent */
consentsRouter.delete('/:id', requireRole('patient'), async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data: consent } = (await supabase
      .from('consents')
      .select('id, patient_id')
      .eq('id', req.params.id)
      .maybeSingle()) as PostgrestSingleResponse<{ id: string; patient_id: string }>;

    if (!consent) return notFound(res, 'Consent not found');
    if (consent.patient_id !== req.user!.id) return forbidden(res);

    await supabase
      .from('consents')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', req.params.id);

    await writeAudit({
      userId: req.user!.id,
      role: req.user!.role,
      action: 'CONSENT_REVOKED',
      resourceType: 'consent',
      resourceId: consent.id,
    });

    res.json({ message: 'Consent revoked' });
  } catch (err) {
    serverError(res, err);
  }
});
