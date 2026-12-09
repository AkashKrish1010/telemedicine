import { z } from 'zod';
import { email, password, phone, uuid } from './common.js';

export const ROLES = ['patient', 'doctor', 'admin'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = (typeof ROLES)[number];

export const patientRegisterSchema = z.object({
  role: z.literal('patient'),
  email,
  password,
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  phone,
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
    .refine((d) => new Date(d) < new Date(), 'Date of birth must be in the past'),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']),
  bloodType: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'])
    .default('unknown'),
});

export const doctorRegisterSchema = z.object({
  role: z.literal('doctor'),
  email,
  password,
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  phone,
  specialization: z.string().trim().min(2, 'Specialization is required').max(80),
  licenseNumber: z.string().trim().min(4, 'License number is required').max(40),
  yearsExperience: z.coerce.number().int().min(0).max(60),
  consultFee: z.coerce.number().min(0).max(10000),
  bio: z.string().trim().max(600).optional().default(''),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const resetRequestSchema = z.object({ email });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  phone: phone.optional(),
});

export const doctorApprovalSchema = z.object({
  doctorId: uuid,
  approve: z.boolean(),
});

export type PatientRegisterInput = z.infer<typeof patientRegisterSchema>;
export type DoctorRegisterInput = z.infer<typeof doctorRegisterSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
