import { z } from 'zod';

import { emailSchema } from '@/lib/validations/common.schema';

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: emailSchema,
  company: z.string().trim().max(100).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
  // Honeypot: real users never fill this in; bots that autofill every field do.
  website: z.string().max(0).optional().or(z.literal('')),
});

export type ContactFormInput = z.infer<typeof contactFormSchema>;
