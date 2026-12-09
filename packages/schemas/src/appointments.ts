import { z } from 'zod';
import { uuid } from './common.js';

export const APPOINTMENT_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'IN_CONSULT',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
] as const;
export const appointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);

export const bookAppointmentSchema = z.object({
  doctorId: uuid,
  slotStart: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(3, 'Describe the reason for your visit').max(400),
});

export const updateAppointmentSchema = z.object({
  status: appointmentStatusSchema,
});

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
