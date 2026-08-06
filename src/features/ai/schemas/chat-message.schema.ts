import { z } from 'zod';

export const chatMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(2000, 'Message is too long (max 2000 characters).'),
});

export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
