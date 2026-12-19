import type { ChannelType } from '@/generated/prisma/client';

// Human-readable labels for each OTA channel — shared between the
// Channel Manager UI and syncChannel()'s "not yet connected" messages so
// both say exactly the same thing about the same channel.
export const CHANNEL_LABELS: Record<ChannelType, string> = {
  BOOKING_COM: 'Booking.com',
  AIRBNB: 'Airbnb',
  EXPEDIA: 'Expedia',
  AGODA: 'Agoda',
  GOIBIBO: 'Goibibo',
  MANUAL: 'Manual',
  AIOSELL: 'Aiosell (Channel Manager)',
  MAKEMYTRIP: 'MakeMyTrip',
};
