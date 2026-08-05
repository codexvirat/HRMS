import { z } from 'zod';

export const unitOfMeasureSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  symbol: z.string().trim().min(1, 'Symbol is required').max(10),
});

export type UnitOfMeasureInput = z.infer<typeof unitOfMeasureSchema>;
