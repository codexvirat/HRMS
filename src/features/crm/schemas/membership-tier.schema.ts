import { z } from 'zod';

export const membershipTierSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  minPoints: z.coerce.number().int().min(0, 'Minimum points cannot be negative'),
  discountPercent: z.coerce
    .number()
    .min(0, 'Discount cannot be negative')
    .max(100, 'Discount cannot exceed 100%')
    .default(0),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export type MembershipTierInput = z.infer<typeof membershipTierSchema>;
