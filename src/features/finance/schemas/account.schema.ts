import { z } from 'zod';

export const accountTypeEnum = z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']);

export const chartOfAccountSchema = z.object({
  code: z.string().trim().min(1, 'Code is required').max(20),
  name: z.string().trim().min(1, 'Name is required').max(150),
  type: accountTypeEnum,
});

export type ChartOfAccountInput = z.infer<typeof chartOfAccountSchema>;
