import { z } from 'zod';

export const reservationSchema = z
  .object({
    guestId: z.string().min(1, 'Guest is required'),
    roomTypeId: z.string().min(1, 'Room type is required'),
    roomId: z.string().min(1, 'Room is required'),
    checkInDate: z.string().min(1, 'Check-in date is required'),
    checkOutDate: z.string().min(1, 'Check-out date is required'),
    adults: z.coerce.number().int().min(1).max(20).default(1),
    children: z.coerce.number().int().min(0).max(20).default(0),
    notes: z.string().trim().max(500).optional().or(z.literal('')),
  })
  .refine((data) => new Date(data.checkOutDate) > new Date(data.checkInDate), {
    message: 'Check-out date must be after check-in date',
    path: ['checkOutDate'],
  });

export type ReservationInput = z.infer<typeof reservationSchema>;
