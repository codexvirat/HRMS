import { z } from 'zod';

export const addOrderItemSchema = z.object({
  menuItemId: z.string().min(1, 'Menu item is required'),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  notes: z.string().trim().max(300).optional().or(z.literal('')),
});

export type AddOrderItemInput = z.infer<typeof addOrderItemSchema>;
