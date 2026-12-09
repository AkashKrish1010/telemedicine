import { z } from 'zod';
import { uuid } from './common.js';

export const grantConsentSchema = z.object({
  doctorId: uuid,
  scope: z.enum(['ehr_full', 'consultation_only']).default('ehr_full'),
});

export const consentIdSchema = z.object({ consentId: uuid });
