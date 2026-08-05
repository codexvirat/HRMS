import { z } from 'zod';

export const financePaymentMethodEnum = z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER']);

// Overpayment (amount exceeding the invoice/order's remaining balance) can't
// be checked here since it needs a database read — that guard lives in the
// action. This schema only validates what's knowable from the input alone.
export const invoicePaymentSchema = z.object({
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  method: financePaymentMethodEnum,
  bankAccountId: z.string().trim().optional().or(z.literal('')),
});

export type InvoicePaymentInput = z.infer<typeof invoicePaymentSchema>;
