import { z } from 'zod';

export const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  contactName: z.string().trim().max(150).optional().or(z.literal('')),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  gstNumber: z.string().trim().max(30).optional().or(z.literal('')),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
