import { z } from 'zod';

export const checkoutAdjustmentsSchema = z.object({
  discountAmount: z.coerce.number().min(0).default(0),
  tipAmount: z.coerce.number().min(0).default(0),
  taxAmount: z.coerce.number().min(0).default(0),
});

export const paymentSchema = z.object({
  method: z.enum(['CASH', 'CARD', 'UPI', 'OTHER']),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
});

export type CheckoutAdjustmentsInput = z.infer<typeof checkoutAdjustmentsSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;
