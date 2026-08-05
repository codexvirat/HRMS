import { z } from 'zod';

export const subscriptionStatusEnum = z.enum(['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED']);

export const subscriptionSchema = z.object({
  planId: z.string().trim().min(1, 'Select a plan'),
  status: subscriptionStatusEnum,
  currentPeriodEnd: z.string().trim().min(1, 'Current period end date is required'),
});
export type SubscriptionInput = z.infer<typeof subscriptionSchema>;
