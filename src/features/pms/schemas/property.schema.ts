import { z } from 'zod';

export const propertySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  type: z.enum(['HOTEL', 'RESTAURANT', 'BOTH']),
});

export type PropertyInput = z.infer<typeof propertySchema>;
