import { z } from 'zod';

export const publicBookingSchema = z
  .object({
    roomTypeId: z.string().min(1, 'Select a room type'),
    checkInDate: z.string().min(1, 'Check-in date is required'),
    checkOutDate: z.string().min(1, 'Check-out date is required'),
    adults: z.coerce.number().int().min(1, 'At least 1 adult is required').max(20),
    children: z.coerce.number().int().min(0).max(20).default(0),
    guestName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    guestEmail: z.string().trim().toLowerCase().email('Enter a valid email address'),
    guestPhone: z.string().trim().min(5, 'Enter a valid phone number').max(30),
  })
  .refine((data) => new Date(data.checkOutDate) > new Date(data.checkInDate), {
    message: 'Check-out must be after check-in',
    path: ['checkOutDate'],
  });

export type PublicBookingInput = z.infer<typeof publicBookingSchema>;
