import { describe, expect, it } from 'vitest';

import { campaignSchema } from './campaign.schema';

describe('campaignSchema', () => {
  it('accepts a valid ALL-audience campaign', () => {
    const result = campaignSchema.safeParse({
      name: 'August blast',
      channel: 'SMS',
      message: 'Hello!',
      audience: 'ALL',
    });
    expect(result.success).toBe(true);
  });

  it('accepts a TIER audience with a tier id', () => {
    const result = campaignSchema.safeParse({
      name: 'Gold only',
      channel: 'EMAIL',
      message: 'VIP offer',
      audience: 'TIER',
      audienceTierId: 'tier_gold',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a TIER audience without a tier id', () => {
    const result = campaignSchema.safeParse({
      name: 'Gold only',
      channel: 'EMAIL',
      message: 'VIP offer',
      audience: 'TIER',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a missing message', () => {
    const result = campaignSchema.safeParse({
      name: 'Empty',
      channel: 'SMS',
      message: '',
      audience: 'ALL',
    });
    expect(result.success).toBe(false);
  });

  it('rejects an invalid channel', () => {
    const result = campaignSchema.safeParse({
      name: 'Bad channel',
      channel: 'FAX',
      message: 'Hi',
      audience: 'ALL',
    });
    expect(result.success).toBe(false);
  });
});
