import { z } from 'zod';

export const channelTypeEnum = z.enum([
  'BOOKING_COM',
  'AIRBNB',
  'EXPEDIA',
  'AGODA',
  'GOIBIBO',
  'MANUAL',
  'AIOSELL',
  'MAKEMYTRIP',
]);

export const channelConnectionSchema = z.object({
  channel: channelTypeEnum,
});

export type ChannelConnectionInput = z.infer<typeof channelConnectionSchema>;
