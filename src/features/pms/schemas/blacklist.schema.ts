import { z } from 'zod';

export const blacklistSchema = z.object({
  blacklisted: z.coerce.boolean(),
  blacklistReason: z.string().trim().max(300).optional().or(z.literal('')),
});

export type BlacklistInput = z.infer<typeof blacklistSchema>;
