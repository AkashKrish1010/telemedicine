import { z } from 'zod';
import { uuid } from './common.js';

export const drugSchema = z.object({
  drugName: z.string().trim().min(2, 'Drug name required').max(120),
  dosage: z.string().trim().min(1, 'Dosage required').max(60),
  frequency: z.string().trim().min(1, 'Frequency required').max(60),
  durationDays: z.coerce.number().int().min(1, 'At least 1 day').max(365),
  instructions: z.string().trim().max(300).optional().default(''),
});

export const prescriptionSchema = z.object({
  appointmentId: uuid,
  patientId: uuid,
  diagnosis: z.string().trim().min(3, 'Diagnosis required').max(300),
  drugs: z.array(drugSchema).min(1, 'At least one medication is required').max(10),
  notes: z.string().trim().max(500).optional().default(''),
});

export type PrescriptionInput = z.infer<typeof prescriptionSchema>;
