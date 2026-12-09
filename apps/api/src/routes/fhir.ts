import { Router, type Request, type Response } from 'express';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { serverError, notFound, forbidden } from '../lib/http.js';
import { writeAudit } from '../lib/audit.js';
import { hasActiveConsent } from './consents.js';
import {
  toFhirPatient,
  toFhirPractitioner,
  toFhirAppointment,
  toFhirEncounter,
  toFhirObservationVital,
  toFhirObservationLab,
  toFhirCondition,
  toFhirAllergy,
  toFhirMedicationRequest,
  toFhirConsent,
  toFhirBundle,
} from '../lib/fhir-mapper.js';

export const fhirRouter = Router();

fhirRouter.use(requireAuth);

async function viewerCanAccessPatient(viewer: { id: string; role: string }, patientId: string) {
  if (viewer.role === 'admin') return true;
  if (viewer.role === 'patient') return viewer.id === patientId;
  if (viewer.role === 'doctor') return hasActiveConsent(viewer.id, patientId);
  return false;
}

/** GET /api/fhir/metadata — CapabilityStatement */
fhirRouter.get('/metadata', (_req, res) => {
  res.json({
    resourceType: 'CapabilityStatement',
    status: 'active',
    date: new Date().toISOString(),
    kind: 'instance',
    software: { name: 'MediConnect FHIR facade', version: '0.1.0' },
    fhirVersion: '4.0.1',
    format: ['json'],
    rest: [
      {
        mode: 'server',
        resource: ['Patient', 'Practitioner', 'Appointment', 'Encounter', 'Observation', 'Condition', 'AllergyIntolerance', 'MedicationRequest', 'Consent'].map((r) => ({
          type: r,
          interaction: [{ code: 'read' }],
        })),
      },
    ],
  });
});

/** GET /api/fhir/Patient/:id */
fhirRouter.get('/Patient/:id', async (req: Request, res: Response) => {
  try {
    const user = req.user!;
    if (!(await viewerCanAccessPatient(user, req.params.id))) return forbidden(res, 'Consent required');

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('patients')
      .select('id, date_of_birth, gender, blood_type, profiles(display_name)')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Patient not found');

    res.json(toFhirPatient(data, data.profiles as any));
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/fhir/Practitioner/:id */
fhirRouter.get('/Practitioner/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('doctors')
      .select('id, license_number, specialization, approval_status, profiles(display_name)')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Practitioner not found');
    res.json(toFhirPractitioner(data, data.profiles as any));
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/fhir/Appointment/:id */
fhirRouter.get('/Appointment/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Appointment not found');

    const user = req.user!;
    if (user.role !== 'admin' && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json(toFhirAppointment(data));
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/fhir/Encounter/:id — derived from the appointment */
fhirRouter.get('/Encounter/:id', async (req, res) => {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();
    if (error || !data) return notFound(res, 'Encounter not found');

    const user = req.user!;
    if (user.role !== 'admin' && data.patient_id !== user.id && data.doctor_id !== user.id) {
      return forbidden(res);
    }
    res.json(toFhirEncounter(data));
  } catch (err) {
    serverError(res, err);
  }
});

/** GET /api/fhir/Bundle/:patientId — full consent-checked patient bundle */
fhirRouter.get('/Bundle/:patientId', async (req, res) => {
  try {
    const user = req.user!;
    if (!(await viewerCanAccessPatient(user, req.params.patientId))) {
      await writeAudit({
        userId: user.id, role: user.role, action: 'FHIR_EXPORT',
        resourceType: 'fhir_bundle', resourceId: req.params.patientId, metadata: { allowed: false },
      });
      return forbidden(res, 'Consent required for FHIR export');
    }

    const supabase = getSupabaseAdmin();
    const pid = req.params.patientId;

    const [patient, appts, vitals, labs, conditions, allergies, prescriptions, consents] = await Promise.all([
      supabase.from('patients').select('id, date_of_birth, gender, blood_type, profiles(display_name)').eq('id', pid).single(),
      supabase.from('appointments').select('*').eq('patient_id', pid).order('slot_start', { ascending: false }),
      supabase.from('vitals').select('*').eq('patient_id', pid).order('recorded_at', { ascending: false }).limit(50),
      supabase.from('lab_results').select('*').eq('patient_id', pid).order('collected_at', { ascending: false }).limit(50),
      supabase.from('conditions').select('*').eq('patient_id', pid),
      supabase.from('allergies').select('*').eq('patient_id', pid),
      supabase.from('prescriptions').select('*').eq('patient_id', pid),
      supabase.from('consents').select('*').eq('patient_id', pid),
    ]);

    if (patient.error || !patient.data) return notFound(res, 'Patient not found');

    const resources: any[] = [
      toFhirPatient(patient.data, patient.data.profiles as any),
    ];

    for (const c of consents.data ?? []) resources.push(toFhirConsent(c));
    for (const a of appts.data ?? []) {
      resources.push(toFhirAppointment(a));
      if (a.status === 'COMPLETED' || a.status === 'IN_CONSULT') resources.push(toFhirEncounter(a));
    }
    for (const v of vitals.data ?? []) resources.push(toFhirObservationVital(v));
    for (const l of labs.data ?? []) resources.push(toFhirObservationLab(l));
    for (const c of conditions.data ?? []) resources.push(toFhirCondition(c));
    for (const a of allergies.data ?? []) resources.push(toFhirAllergy(a));
    for (const rx of prescriptions.data ?? []) {
      const drugs = (rx.drugs as any[]) ?? [];
      drugs.forEach((d, i) => resources.push(toFhirMedicationRequest(rx, d, i)));
    }

    await writeAudit({
      userId: user.id, role: user.role, action: 'FHIR_EXPORT',
      resourceType: 'fhir_bundle', resourceId: pid,
      metadata: { allowed: true, resourceCount: resources.length },
    });

    res.json(toFhirBundle(resources));
  } catch (err) {
    serverError(res, err);
  }
});
