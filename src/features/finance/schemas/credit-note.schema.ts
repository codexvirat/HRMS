import { z } from 'zod';

// Exactly one of invoiceId/posOrderId must be set. The refine below reports
// the XOR violation on `invoiceId` since that's what the credit note form
// renders first, but createCreditNote() re-validates this against the
// database regardless (see its doc comment).
export const creditNoteSchema = z
  .object({
    invoiceId: z.string().trim().optional().or(z.literal('')),
    posOrderId: z.string().trim().optional().or(z.literal('')),
    amount: z.coerce.number().positive('Amount must be greater than 0'),
    reason: z.string().trim().min(1, 'Reason is required').max(300),
  })
  .refine((data) => Boolean(data.invoiceId) !== Boolean(data.posOrderId), {
    message: 'Select either an invoice or a POS order, not both',
    path: ['invoiceId'],
  });

export type CreditNoteInput = z.infer<typeof creditNoteSchema>;
