import { z } from 'zod';

export const guestSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  idProofType: z.string().trim().max(50).optional().or(z.literal('')),
  idProofNumber: z.string().trim().max(50).optional().or(z.literal('')),
  // Only relevant for a B2B guest claiming input tax credit on the GST
  // e-invoice — most guests won't have one.
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z0-9]{13}$/, 'Use a valid 15-character GSTIN')
    .optional()
    .or(z.literal('')),
});

export type GuestInput = z.infer<typeof guestSchema>;
