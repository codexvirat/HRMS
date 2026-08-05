import { z } from 'zod';

export const guestSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  idProofType: z.string().trim().max(50).optional().or(z.literal('')),
  idProofNumber: z.string().trim().max(50).optional().or(z.literal('')),
});

export type GuestInput = z.infer<typeof guestSchema>;
