import { z } from 'zod';

export const taxRateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  ratePercent: z.coerce
    .number()
    .min(0, 'Rate cannot be negative')
    .max(100, 'Rate cannot exceed 100%'),
});

export type TaxRateInput = z.infer<typeof taxRateSchema>;
