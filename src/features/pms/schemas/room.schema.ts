import { z } from 'zod';

export const roomSchema = z.object({
  roomTypeId: z.string().min(1, 'Room type is required'),
  propertyId: z.string().trim().optional().or(z.literal('')),
  number: z.string().trim().min(1, 'Room number is required').max(20),
  floor: z.string().trim().max(20).optional().or(z.literal('')),
});

export type RoomInput = z.infer<typeof roomSchema>;
