import { z } from 'zod';

export const adjustmentLineSchema = z.object({
  itemId: z.string().min(1, 'Item is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
});

// WASTAGE/DAMAGE/EXPIRY only ever remove stock; CORRECTION can go either
// way (found stock vs. a paperwork write-down), so direction is explicit
// rather than inferred from the reason.
export const stockAdjustmentSchema = z.object({
  warehouseId: z.string().min(1, 'Warehouse is required'),
  reason: z.enum(['WASTAGE', 'DAMAGE', 'EXPIRY', 'CORRECTION']),
  direction: z.enum(['INCREASE', 'DECREASE']),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  lines: z.array(adjustmentLineSchema).min(1, 'Add at least one line item'),
});

export type AdjustmentLineInput = z.infer<typeof adjustmentLineSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
