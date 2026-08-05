import { z } from 'zod';

export const inventoryCategorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
});

export type InventoryCategoryInput = z.infer<typeof inventoryCategorySchema>;
