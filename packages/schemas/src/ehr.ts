import { z } from 'zod';

export const vitalsSchema = z.object({
  patientId: z.string().uuid(),
  weightKg: z.coerce.number().min(1).max(400).optional(),
  heightCm: z.coerce.number().min(30).max(260).optional(),
  bpSystolic: z.coerce.number().int().min(50).max(300).optional(),
  bpDiastolic: z.coerce.number().int().min(30).max(200).optional(),
  pulse: z.coerce.number().int().min(20).max(250).optional(),
  tempC: z.coerce.number().min(30).max(45).optional(),
  spo2: z.coerce.number().int().min(50).max(100).optional(),
  recordedAt: z.string().datetime({ offset: true }).optional(),
}).refine(
  (v) =>
    v.bpSystolic === undefined ||
    v.bpDiastolic === undefined ||
    v.bpSystolic > v.bpDiastolic,
  { message: 'Systolic pressure must exceed diastolic' },
);

export const conditionSchema = z.object({
  patientId: z.string().uuid(),
  code: z.string().trim().min(2).max(20),
  description: z.string().trim().min(3).max(200),
  clinicalStatus: z.enum(['active', 'recurrence', 'relapse', 'inactive', 'remission', 'resolved']),
  onsetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const allergySchema = z.object({
  patientId: z.string().uuid(),
  substance: z.string().trim().min(2).max(120),
  reaction: z.string().trim().min(2).max(200),
  severity: z.enum(['mild', 'moderate', 'severe']),
});

export const labResultSchema = z.object({
  patientId: z.string().uuid(),
  testName: z.string().trim().min(2).max(120),
  resultValue: z.string().trim().min(1).max(50),
  unit: z.string().trim().max(30).optional(),
  referenceRange: z.string().trim().max(60).optional(),
  collectedAt: z.string().datetime({ offset: true }).optional(),
});

export const medicationSchema = z.object({
  patientId: z.string().uuid(),
  drugName: z.string().trim().min(2).max(120),
  dosage: z.string().trim().min(1).max(60),
  frequency: z.string().trim().min(1).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
