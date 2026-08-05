import { z } from 'zod';

export const bankAccountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  bankName: z.string().trim().min(1, 'Bank name is required').max(150),
  accountNumber: z.string().trim().min(1, 'Account number is required').max(60),
  openingBalance: z.coerce.number().min(0, 'Opening balance cannot be negative').default(0),
});

export type BankAccountInput = z.infer<typeof bankAccountSchema>;
