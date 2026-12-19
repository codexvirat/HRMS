import { describe, expect, it } from 'vitest';

import { channelConnectionSchema } from './channel-connection.schema';

describe('channelConnectionSchema', () => {
  it('accepts every documented channel', () => {
    for (const channel of [
      'BOOKING_COM',
      'AIRBNB',
      'EXPEDIA',
      'AGODA',
      'GOIBIBO',
      'MANUAL',
      'AIOSELL',
      'MAKEMYTRIP',
    ]) {
      expect(channelConnectionSchema.safeParse({ channel }).success).toBe(true);
    }
  });

  it('rejects an unknown channel', () => {
    expect(channelConnectionSchema.safeParse({ channel: 'VRBO' }).success).toBe(false);
  });

  it('rejects a missing channel', () => {
    expect(channelConnectionSchema.safeParse({}).success).toBe(false);
  });
});
