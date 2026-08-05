import { z } from 'zod';

export const tableSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(20),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(50),
});

export type TableInput = z.infer<typeof tableSchema>;
