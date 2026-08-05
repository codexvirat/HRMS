import { z } from 'zod';

export const twoFactorSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export type TwoFactorInput = z.infer<typeof twoFactorSchema>;
