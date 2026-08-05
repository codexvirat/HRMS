import { z } from 'zod';

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
});
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
