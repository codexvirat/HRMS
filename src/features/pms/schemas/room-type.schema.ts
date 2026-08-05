import { z } from 'zod';

export const roomTypeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  baseRate: z.coerce.number().positive('Base rate must be greater than 0'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').max(20),
  amenities: z.string().trim().max(500).optional().or(z.literal('')),
});

export type RoomTypeInput = z.infer<typeof roomTypeSchema>;
