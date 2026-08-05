import { z } from 'zod';

export const warehouseSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  location: z.string().trim().max(200).optional().or(z.literal('')),
});

export type WarehouseInput = z.infer<typeof warehouseSchema>;
