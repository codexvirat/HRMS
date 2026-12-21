import { z } from 'zod';

import { gstRateFieldSchema, shortCodeSchema } from './menu-billing.schema';

export const menuItemSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  name: z.string().trim().min(1, 'Name is required').max(150),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  price: z.coerce.number().positive('Price must be greater than 0'),
  shortCode: z.preprocess((v) => v ?? '', shortCodeSchema),
  gstRatePercent: z.preprocess((v) => v ?? '', gstRateFieldSchema),
});

export type MenuItemInput = z.infer<typeof menuItemSchema>;
