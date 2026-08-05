import { z } from 'zod';

export const transferLineSchema = z.object({
  itemId: z.string().min(1, 'Item is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
});

export const stockTransferSchema = z
  .object({
    fromWarehouseId: z.string().min(1, 'Source warehouse is required'),
    toWarehouseId: z.string().min(1, 'Destination warehouse is required'),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
    lines: z.array(transferLineSchema).min(1, 'Add at least one line item'),
  })
  .refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
    message: 'Source and destination warehouses must be different',
    path: ['toWarehouseId'],
  });

export type TransferLineInput = z.infer<typeof transferLineSchema>;
export type StockTransferInput = z.infer<typeof stockTransferSchema>;
