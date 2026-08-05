import { z } from 'zod';

import { emailSchema } from '@/lib/validations/common.schema';

export const demoBookingSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: emailSchema,
  company: z.string().trim().max(100).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s()-]{6,19}$/, 'Enter a valid phone number')
    .optional()
    .or(z.literal('')),
  preferredDate: z.coerce.date().optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  // Honeypot: real users never fill this in; bots that autofill every field do.
  website: z.string().max(0).optional().or(z.literal('')),
});

export type DemoBookingInput = z.infer<typeof demoBookingSchema>;
