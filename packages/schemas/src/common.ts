import { z } from 'zod';

export const uuid = z.string().uuid('Must be a valid id');
export const email = z.string().trim().toLowerCase().email('Enter a valid email address');
export const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{7,15}$/, 'Enter a valid phone number');

export const isoDate = z.string().datetime({ offset: true });

export type ApiError = { error: string; issues?: unknown };
