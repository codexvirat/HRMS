import { z } from 'zod';

export const poLineSchema = z.object({
  itemId: z.string().min(1, 'Item is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
});

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1, 'Supplier is required'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  lines: z.array(poLineSchema).min(1, 'Add at least one line item'),
});

// A receive line carries the ordered quantity alongside it so the schema
// can reject over-receiving without a second round-trip to the database.
export const receiveLineSchema = z
  .object({
    poItemId: z.string().min(1),
    orderedQuantity: z.coerce.number().nonnegative(),
    quantity: z.coerce.number().positive('Received quantity must be greater than 0'),
    unitCost: z.coerce.number().min(0, 'Unit cost cannot be negative'),
    batchNo: z.string().trim().min(1, 'Batch number is required').max(60),
    expiryDate: z.string().trim().optional().or(z.literal('')),
  })
  .refine((data) => data.quantity <= data.orderedQuantity, {
    message: 'Received quantity cannot exceed the ordered quantity',
    path: ['quantity'],
  });

export const receivePurchaseOrderSchema = z.object({
  warehouseId: z.string().min(1, 'Warehouse is required'),
  lines: z.array(receiveLineSchema).min(1, 'Add at least one line to receive'),
});

export type PoLineInput = z.infer<typeof poLineSchema>;
export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>;
export type ReceiveLineInput = z.infer<typeof receiveLineSchema>;
export type ReceivePurchaseOrderInput = z.infer<typeof receivePurchaseOrderSchema>;
