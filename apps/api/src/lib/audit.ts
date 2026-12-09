import { getSupabaseAdmin } from './supabase.js';

export type AuditAction =
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'REGISTER_PATIENT'
  | 'REGISTER_DOCTOR'
  | 'DOCTOR_APPROVED'
  | 'DOCTOR_REJECTED'
  | 'APPOINTMENT_BOOKED'
  | 'APPOINTMENT_STATUS_CHANGED'
  | 'APPOINTMENT_CANCELLED'
  | 'CONSENT_GRANTED'
  | 'CONSENT_REVOKED'
  | 'EHR_READ'
  | 'EHR_WRITE'
  | 'PRESCRIPTION_ISSUED'
  | 'PAYMENT_INITIATED'
  | 'PAYMENT_COMPLETED'
  | 'CALL_STARTED'
  | 'CALL_ENDED'
  | 'ADMIN_ACTION'
  | 'FHIR_EXPORT';

/**
 * Append-only audit writer. Failures are logged but never block the request path —
 * but they are surfaced to the server console so they are noticed during testing.
 */
export async function writeAudit(params: {
  userId: string | null;
  role: string | null;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('audit_logs').insert({
      user_id: params.userId,
      role: params.role,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      metadata: params.metadata ?? {},
    });
    if (error) console.error('[audit] insert failed:', error.message);
  } catch (err) {
    console.error('[audit] write error:', err);
  }
}
