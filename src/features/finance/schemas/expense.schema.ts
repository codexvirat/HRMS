import { z } from 'zod';

import { financePaymentMethodEnum } from './invoice-payment.schema';

export const expenseSchema = z
  .object({
    categoryAccountId: z.string().min(1, 'Category is required'),
    supplierId: z.string().trim().optional().or(z.literal('')),
    description: z.string().trim().min(1, 'Description is required').max(200),
    amount: z.coerce.number().positive('Amount must be greater than 0'),
    taxRateId: z.string().trim().optional().or(z.literal('')),
    taxAmount: z.coerce.number().min(0, 'Tax amount cannot be negative').default(0),
    method: financePaymentMethodEnum,
    bankAccountId: z.string().trim().optional().or(z.literal('')),
    expenseDate: z.string().trim().min(1, 'Date is required'),
  })
  .refine(
    (data) =>
      !(data.method === 'BANK_TRANSFER' || data.method === 'CARD') || Boolean(data.bankAccountId),
    {
      message: 'Select a bank account for this payment method',
      path: ['bankAccountId'],
    },
  );

export type ExpenseInput = z.infer<typeof expenseSchema>;
