import { z } from 'zod';

// audienceTierId is required precisely when audience === 'TIER' — a
// cross-field rule, hence the refine (same pattern as
// credit-note.schema.ts's invoiceId/posOrderId XOR check).
export const campaignSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    channel: z.enum(['SMS', 'WHATSAPP', 'EMAIL']),
    message: z.string().trim().min(1, 'Message is required').max(500),
    audience: z.enum(['ALL', 'BIRTHDAY_THIS_MONTH', 'ANNIVERSARY_THIS_MONTH', 'TIER']),
    audienceTierId: z.string().trim().optional(),
  })
  .refine((data) => data.audience !== 'TIER' || Boolean(data.audienceTierId), {
    message: 'Select a membership tier for a tier-based audience',
    path: ['audienceTierId'],
  });

export type CampaignInput = z.infer<typeof campaignSchema>;
