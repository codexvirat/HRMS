import { z } from 'zod';

import { emailSchema, passwordSchema } from '@/lib/validations/common.schema';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    organizationName: z
      .string()
      .trim()
      .min(2, 'Business name must be at least 2 characters')
      .max(100),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export function slugifyOrganizationName(name: string): string {
  const base =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'org';
  // Random suffix keeps the slug unique without a DB round-trip and covers
  // the case where the sanitized name alone is shorter than the min length.
  return `${base}-${Math.random().toString(36).slice(2, 8)}`;
}
