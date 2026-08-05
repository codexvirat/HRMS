import { z } from 'zod';

export const guestFeedbackSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional().or(z.literal('')),
});

export type GuestFeedbackInput = z.infer<typeof guestFeedbackSchema>;
