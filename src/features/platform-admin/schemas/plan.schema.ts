import { z } from 'zod';

// Empty-string-safe optional positive integer, for the "unlimited" case
// (maxUsers/maxProperties left blank means no cap) coming from a plain
// FormData text input rather than a real number field.
const optionalPositiveInt = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== '' ? Number(value) : null))
  .refine((value) => value === null || (Number.isInteger(value) && value > 0), {
    message: 'Must be a positive whole number, or left blank for unlimited',
  });

export const planSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Slug is required')
    .max(60)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only'),
  priceMonthly: z.coerce.number().min(0, 'Price cannot be negative'),
  priceYearly: z.coerce.number().min(0, 'Price cannot be negative'),
  maxUsers: optionalPositiveInt,
  maxProperties: optionalPositiveInt,
  // Comma-separated in the form textarea; stored as a Postgres String[].
  features: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((feature) => feature.trim())
        .filter(Boolean),
    ),
  isActive: z.coerce.boolean().optional().default(true),
});
export type PlanInput = z.infer<typeof planSchema>;
