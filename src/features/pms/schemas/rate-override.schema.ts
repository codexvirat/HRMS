import { z } from 'zod';

export const rateOverrideSchema = z.object({
  roomTypeId: z.string().min(1, 'Room type is required'),
  date: z.string().min(1, 'Date is required'),
  rate: z.coerce.number().positive('Rate must be greater than 0'),
  reason: z.string().trim().max(200).optional().or(z.literal('')),
});

export type RateOverrideInput = z.infer<typeof rateOverrideSchema>;
