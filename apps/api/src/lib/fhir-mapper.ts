/**
 * Maps internal database rows to HL7 FHIR R4 resources.
 * Spec: https://hl7.org/fhir/R4/
 */

type Row = Record<string, any>;

export const FHIR_NS = 'https://mediconnect.example/fhir';

/** Patient → FHIR Patient */
export function toFhirPatient(patient: Row, profile: Row | undefined) {
  return {
    resourceType: 'Patient',
    id: patient.id,
    meta: { profile: ['http://hl7.org/fhir/StructureDefinition/Patient'] },
    identifier: [
      { system: `${FHIR_NS}/patient-id`, value: patient.id },
    ],
    active: true,
    name: [{ text: profile?.display_name ?? 'Unknown', family: (profile?.display_name ?? '').split(' ').slice(-1)[0], given: (profile?.display_name ?? '').split(' ').slice(0, -1) }],
    gender: patient.gender === 'prefer_not_to_say' ? 'unknown' : patient.gender,
    birthDate: patient.date_of_birth,
  };
}

/** Doctor → FHIR Practitioner */
export function toFhirPractitioner(doctor: Row, profile: Row | undefined) {
  return {
    resourceType: 'Practitioner',
    id: doctor.id,
    identifier: [
      { system: `${FHIR_NS}/license`, value: doctor.license_number },
    ],
    active: doctor.approval_status === 'APPROVED',
    name: [{ text: profile?.display_name ?? 'Unknown' }],
    qualification: [
      {
        code: { text: doctor.specialization },
        issuer: { display: 'Medical Council (synthetic)' },
      },
    ],
  };
}

/** Appointment row → FHIR Appointment */
export function toFhirAppointment(appt: Row) {
  const statusMap: Record<string, string> = {
    PENDING: 'proposed',
    CONFIRMED: 'booked',
    IN_CONSULT: 'fulfilled',
    COMPLETED: 'fulfilled',
    CANCELLED: 'cancelled',
    REJECTED: 'declined',
  };
  return {
    resourceType: 'Appointment',
    id: appt.id,
    status: statusMap[appt.status] ?? 'proposed',
    start: appt.slot_start,
    minutesDuration: appt.duration_minutes,
    participant: [
      { actor: { reference: `Patient/${appt.patient_id}` }, status: 'accepted' },
      { actor: { reference: `Practitioner/${appt.doctor_id}` }, status: 'accepted' },
    ],
    description: appt.reason,
  };
}

/** Completed consultation → FHIR Encounter */
export function toFhirEncounter(appt: Row) {
  return {
    resourceType: 'Encounter',
    id: appt.id,
    status: appt.status === 'COMPLETED' ? 'finished' : 'in-progress',
    class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'VR', display: 'virtual' },
    subject: { reference: `Patient/${appt.patient_id}` },
    participant: [{ individual: { reference: `Practitioner/${appt.doctor_id}` } }],
    appointment: [{ reference: `Appointment/${appt.id}` }],
    period: { start: appt.slot_start },
  };
}

/** Vitals row → FHIR Observation (vital-signs) */
export function toFhirObservationVital(vital: Row) {
  const components: any[] = [];
  if (vital.bp_systolic != null && vital.bp_diastolic != null) {
    components.push(
      {
        code: { coding: [{ system: 'http://loinc.org', code: '8480-6', display: 'Systolic blood pressure' }] },
        valueQuantity: { value: vital.bp_systolic, unit: 'mmHg', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' },
      },
      {
        code: { coding: [{ system: 'http://loinc.org', code: '8462-4', display: 'Diastolic blood pressure' }] },
        valueQuantity: { value: vital.bp_diastolic, unit: 'mmHg', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' },
      },
    );
  }
  if (vital.pulse != null) {
    components.push({
      code: { coding: [{ system: 'http://loinc.org', code: '8867-4', display: 'Heart rate' }] },
      valueQuantity: { value: vital.pulse, unit: '/min', system: 'http://unitsofmeasure.org', code: '/min' },
    });
  }
  if (vital.spo2 != null) {
    components.push({
      code: { coding: [{ system: 'http://loinc.org', code: '59408-5', display: 'Oxygen saturation' }] },
      valueQuantity: { value: vital.spo2, unit: '%', system: 'http://unitsofmeasure.org', code: '%' },
    });
  }
  return {
    resourceType: 'Observation',
    id: vital.id,
    status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }] }],
    code: { text: 'Vital signs panel' },
    subject: { reference: `Patient/${vital.patient_id}` },
    effectiveDateTime: vital.recorded_at,
    component: components,
  };
}

/** Lab result row → FHIR Observation (laboratory) */
export function toFhirObservationLab(lab: Row) {
  return {
    resourceType: 'Observation',
    id: lab.id,
    status: 'final',
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory' }] }],
    code: { text: lab.test_name },
    subject: { reference: `Patient/${lab.patient_id}` },
    effectiveDateTime: lab.collected_at,
    valueString: `${lab.result_value}${lab.unit ? ' ' + lab.unit : ''}`,
    referenceRange: lab.reference_range ? [{ text: lab.reference_range }] : undefined,
  };
}

/** Condition row → FHIR Condition */
export function toFhirCondition(cond: Row) {
  const statusMap: Record<string, string> = {
    active: 'active',
    recurrence: 'recurrence',
    relapse: 'relapse',
    inactive: 'inactive',
    remission: 'remission',
    resolved: 'resolved',
  };
  return {
    resourceType: 'Condition',
    id: cond.id,
    clinicalStatus: {
      coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: statusMap[cond.clinical_status] ?? 'active' }],
    },
    code: { coding: [{ code: cond.code }], text: cond.description },
    subject: { reference: `Patient/${cond.patient_id}` },
    onsetDateTime: cond.onset_date,
  };
}

/** Allergy row → FHIR AllergyIntolerance */
export function toFhirAllergy(allergy: Row) {
  const sevMap: Record<string, string> = { mild: 'mild', moderate: 'moderate', severe: 'severe' };
  return {
    resourceType: 'AllergyIntolerance',
    id: allergy.id,
    clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active' }] },
    code: { text: allergy.substance },
    patient: { reference: `Patient/${allergy.patient_id}` },
    reaction: [{ manifestation: [{ text: allergy.reaction }] }],
    criticality: sevMap[allergy.severity] ?? 'unable-to-assess',
  };
}

/** Prescription row → FHIR MedicationRequest */
export function toFhirMedicationRequest(rx: Row, drug: Row, index: number) {
  return {
    resourceType: 'MedicationRequest',
    id: `${rx.id}-${index}`,
    status: 'active',
    intent: 'order',
    medicationCodeableConcept: { text: drug.drugName },
    subject: { reference: `Patient/${rx.patient_id}` },
    requester: { reference: `Practitioner/${rx.doctor_id}` },
    authoredOn: rx.issued_at,
    dosageInstruction: [
      {
        text: `${drug.dosage}, ${drug.frequency}, for ${drug.durationDays} days`,
        timing: { repeat: { boundsDuration: { value: drug.durationDays, unit: 'd', code: 'd', system: 'http://unitsofmeasure.org' } } },
      },
    ],
  };
}

/** Consent row → FHIR Consent */
export function toFhirConsent(consent: Row) {
  return {
    resourceType: 'Consent',
    id: consent.id,
    status: consent.revoked_at ? 'inactive' : 'active',
    scope: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/consentscope', code: 'patient-privacy' }] },
    category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'IDSCL', display: 'information disclosure' }] }],
    patient: { reference: `Patient/${consent.patient_id}` },
    performer: [{ reference: `Patient/${consent.patient_id}` }],
    provision: {
      type: 'permit',
      actor: [{ role: { text: 'healthcare provider' }, reference: { reference: `Practitioner/${consent.doctor_id}` } }],
      period: { start: consent.granted_at, end: consent.revoked_at ?? undefined },
    },
  };
}

/** Wrap a list of resources into a FHIR Bundle */
export function toFhirBundle(resources: any[]) {
  return {
    resourceType: 'Bundle',
    id: `bundle-${Date.now()}`,
    type: 'collection',
    timestamp: new Date().toISOString(),
    entry: resources.map((r) => ({ fullUrl: `${FHIR_NS}/${r.resourceType}/${r.id}`, resource: r })),
  };
}
