import { z } from 'zod';

export const inventoryItemSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  unitId: z.string().min(1, 'Unit is required'),
  sku: z.string().trim().min(1, 'SKU is required').max(40),
  name: z.string().trim().min(1, 'Name is required').max(150),
  reorderLevel: z.coerce.number().min(0, 'Reorder level cannot be negative').default(0),
});

export type InventoryItemInput = z.infer<typeof inventoryItemSchema>;
