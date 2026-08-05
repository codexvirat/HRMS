import { z } from 'zod';

export const orderSchema = z
  .object({
    type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
    tableIds: z.array(z.string()).default([]),
    customerName: z.string().trim().max(150).optional().or(z.literal('')),
    customerPhone: z.string().trim().max(30).optional().or(z.literal('')),
    deliveryAddress: z.string().trim().max(300).optional().or(z.literal('')),
    notes: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'DINE_IN' && data.tableIds.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['tableIds'],
        message: 'Select at least one table',
      });
    }
    if (data.type !== 'DINE_IN' && !data.customerName) {
      ctx.addIssue({
        code: 'custom',
        path: ['customerName'],
        message: 'Customer name is required',
      });
    }
    if (data.type === 'DELIVERY' && !data.deliveryAddress) {
      ctx.addIssue({
        code: 'custom',
        path: ['deliveryAddress'],
        message: 'Delivery address is required',
      });
    }
  });

export type OrderInput = z.infer<typeof orderSchema>;
