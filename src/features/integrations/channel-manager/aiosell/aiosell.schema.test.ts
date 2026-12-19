import { describe, expect, it } from 'vitest';

import {
  AIOSELL_DEFAULT_BASE_URL,
  aiosellCredentialsSchema,
  redactCredentials,
} from './aiosell.schema';

const secret = 'x'.repeat(43);

describe('aiosellCredentialsSchema', () => {
  it('accepts sandbox credentials and defaults the base URL', () => {
    const parsed = aiosellCredentialsSchema.parse({
      hotelCode: 'SANDBOX-PMS',
      partnerSlug: 'hrms',
      webhookSecret: secret,
    });
    expect(parsed.baseUrl).toBe(AIOSELL_DEFAULT_BASE_URL);
    expect(parsed.apiToken).toBeUndefined();
  });

  it('strips a trailing slash from the base URL', () => {
    const parsed = aiosellCredentialsSchema.parse({
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      baseUrl: 'https://sandbox.aiosell.com/',
      webhookSecret: secret,
    });
    expect(parsed.baseUrl).toBe('https://sandbox.aiosell.com');
  });

  it('rejects a non-https base URL, a short secret and a slug with slashes', () => {
    const base = { hotelCode: 'H1', partnerSlug: 'hrms', webhookSecret: secret };
    expect(aiosellCredentialsSchema.safeParse({ ...base, baseUrl: 'http://x.com' }).success).toBe(
      false,
    );
    expect(aiosellCredentialsSchema.safeParse({ ...base, webhookSecret: 'short' }).success).toBe(
      false,
    );
    expect(aiosellCredentialsSchema.safeParse({ ...base, partnerSlug: '../admin' }).success).toBe(
      false,
    );
  });

  it('requires hotelCode', () => {
    expect(
      aiosellCredentialsSchema.safeParse({ partnerSlug: 'hrms', webhookSecret: secret }).success,
    ).toBe(false);
  });
});

describe('redactCredentials', () => {
  it('masks secrets and keeps identifiers', () => {
    const redacted = redactCredentials({
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      apiToken: 'tok',
      webhookSecret: secret,
    });
    expect(redacted).toMatchObject({ hotelCode: 'H1', apiToken: '••••', webhookSecret: '••••' });
    expect(JSON.stringify(redacted)).not.toContain(secret);
  });
});
