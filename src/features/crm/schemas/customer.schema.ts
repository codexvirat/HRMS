import { z } from 'zod';

// Manual create/edit — most Customers are auto-created by the PMS/POS hooks
// (see actions/customer.action.ts), but staff can also add or correct one
// by hand (e.g. capturing a walk-in's birthday for future campaigns).
export const customerSchema = z.object({
  phone: z.string().trim().min(3, 'Phone is required').max(30),
  name: z.string().trim().max(100).optional().or(z.literal('')),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  dateOfBirth: z.string().optional().or(z.literal('')),
  anniversaryDate: z.string().optional().or(z.literal('')),
});

export type CustomerInput = z.infer<typeof customerSchema>;
