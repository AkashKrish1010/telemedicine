import { z } from 'zod';
import { uuid } from './common.js';

export const createPaymentIntentSchema = z.object({
  invoiceId: uuid,
});

export const INVOICE_STATUSES = ['UNPAID', 'PAID', 'REFUNDED', 'FAILED'] as const;
export const invoiceStatusSchema = z.enum(INVOICE_STATUSES);
