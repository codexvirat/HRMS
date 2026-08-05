import { z } from 'zod';

// discountValue's upper bound depends on discountType (PERCENT caps at 100,
// FIXED does not), and validTo must be after validFrom when both are set —
// neither rule is expressible as a single-field constraint, hence the two
// object-level refines below (same pattern as
// pms/schemas/reservation.schema.ts's checkOutDate > checkInDate check).
export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'Code must be at least 2 characters')
      .max(30)
      .transform((v) => v.toUpperCase()),
    discountType: z.enum(['PERCENT', 'FIXED']),
    discountValue: z.coerce.number().positive('Discount value must be greater than 0'),
    // Caller normalizes absent/blank FormData fields to `undefined` before
    // safeParse (see coupon.action.ts) rather than threading `z.literal('')`
    // through every optional field here.
    maxUses: z.coerce.number().int().positive().optional(),
    validFrom: z.string().optional(),
    validTo: z.string().optional(),
    // z.coerce.boolean() would turn the string "false" into `true` (any
    // non-empty string is truthy) — deliberately spelled out instead.
    isActive: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v !== 'false'),
  })
  .refine((data) => data.discountType !== 'PERCENT' || data.discountValue <= 100, {
    message: 'A percent discount cannot exceed 100',
    path: ['discountValue'],
  })
  .refine(
    (data) => {
      if (!data.validFrom || !data.validTo) return true;
      return new Date(data.validTo) > new Date(data.validFrom);
    },
    { message: 'Valid-to date must be after valid-from date', path: ['validTo'] },
  );

export type CouponInput = z.infer<typeof couponSchema>;
