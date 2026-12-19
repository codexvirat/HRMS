import { describe, expect, it } from 'vitest';

import bookSample from './__fixtures__/book.sample.json';
import cancelSample from './__fixtures__/cancel.sample.json';
import modifySample from './__fixtures__/modify.sample.json';
import {
  AIOSELL_DEFAULT_BASE_URL,
  aiosellCredentialsSchema,
  aiosellReservationWebhookSchema,
  redactCredentials,
  stripCardData,
} from './aiosell.schema';

const secret = 'x'.repeat(43);

describe('aiosellCredentialsSchema', () => {
  it('accepts sandbox credentials and defaults the base URL', () => {
    const parsed = aiosellCredentialsSchema.parse({
      hotelCode: 'sandbox-pms',
      partnerSlug: 'sample-pms',
      username: 'sandboxpms',
      password: 'sandboxpms',
      webhookSecret: secret,
    });
    expect(parsed.baseUrl).toBe(AIOSELL_DEFAULT_BASE_URL);
  });

  it('strips a trailing slash from the base URL', () => {
    const parsed = aiosellCredentialsSchema.parse({
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      baseUrl: 'https://sandbox.aiosell.com/',
      username: 'u',
      password: 'p',
      webhookSecret: secret,
    });
    expect(parsed.baseUrl).toBe('https://sandbox.aiosell.com');
  });

  it('rejects a non-https base URL, a short secret and a slug with slashes', () => {
    const base = {
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      username: 'u',
      password: 'p',
      webhookSecret: secret,
    };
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

  it.each(['hotelCode', 'username', 'password'])('requires %s', (field) => {
    const full: Record<string, string> = {
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      username: 'u',
      password: 'p',
      webhookSecret: secret,
    };
    delete full[field];
    expect(aiosellCredentialsSchema.safeParse(full).success).toBe(false);
  });
});

describe('redactCredentials', () => {
  it('masks secrets and keeps identifiers', () => {
    const redacted = redactCredentials({
      hotelCode: 'H1',
      partnerSlug: 'hrms',
      username: 'u',
      password: 'pw-secret',
      webhookSecret: secret,
    });
    expect(redacted).toMatchObject({ hotelCode: 'H1', password: '••••', webhookSecret: '••••' });
    expect(JSON.stringify(redacted)).not.toContain('pw-secret');
    expect(JSON.stringify(redacted)).not.toContain(secret);
  });
});

describe('aiosellReservationWebhookSchema', () => {
  it('parses the book sample', () => {
    const parsed = aiosellReservationWebhookSchema.parse(bookSample);
    expect(parsed).toMatchObject({
      action: 'book',
      hotelCode: 'SANDBOX-PMS',
      bookingId: 'MMT-0001',
      pah: false,
      amount: { amountBeforeTax: 7200, tax: 864, amountAfterTax: 8064 },
    });
    expect(parsed.rooms?.[0]?.prices).toHaveLength(2);
  });

  it('parses the modify and cancel samples', () => {
    expect(aiosellReservationWebhookSchema.parse(modifySample).action).toBe('modify');
    const cancel = aiosellReservationWebhookSchema.parse(cancelSample);
    expect(cancel).toMatchObject({ action: 'cancel', bookingId: 'MMT-0001' });
    expect(cancel.rooms).toBeUndefined();
  });

  it.each(['action', 'hotelCode', 'bookingId'])('rejects a payload missing %s', (field) => {
    const payload: Record<string, unknown> = { ...cancelSample };
    delete payload[field];
    expect(aiosellReservationWebhookSchema.safeParse(payload).success).toBe(false);
  });

  it('rejects an unknown action and an empty bookingId', () => {
    expect(
      aiosellReservationWebhookSchema.safeParse({ ...cancelSample, action: 'delete' }).success,
    ).toBe(false);
    expect(
      aiosellReservationWebhookSchema.safeParse({ ...cancelSample, bookingId: '  ' }).success,
    ).toBe(false);
  });

  it('keeps unknown extra fields (passthrough) at every level', () => {
    const parsed = aiosellReservationWebhookSchema.parse({
      ...bookSample,
      someNewField: 42,
      guest: { ...bookSample.guest, loyaltyId: 'L1' },
    }) as Record<string, unknown> & { guest: Record<string, unknown> };
    expect(parsed.someNewField).toBe(42);
    expect(parsed.guest.loyaltyId).toBe('L1');
    expect(parsed.guest.address).toEqual({ city: 'Pune' });
  });

  it('coerces loosely typed values', () => {
    const parsed = aiosellReservationWebhookSchema.parse({
      action: 'BOOK',
      hotelCode: 'H1',
      bookingId: 12345,
      pah: 'true',
      amount: { amountAfterTax: '1500.50' },
      rooms: [{ roomCode: 'DLX', occupancy: { adults: '2' }, prices: [{ sellRate: '1000' }] }],
    });
    expect(parsed.action).toBe('book');
    expect(parsed.bookingId).toBe('12345');
    expect(parsed.pah).toBe(true);
    expect(parsed.amount?.amountAfterTax).toBe(1500.5);
    expect(parsed.rooms?.[0]?.occupancy?.adults).toBe(2);
    expect(parsed.rooms?.[0]?.prices?.[0]?.sellRate).toBe(1000);
  });
});

describe('stripCardData', () => {
  it('drops the creditCard block and keeps everything else', () => {
    const stripped = stripCardData({ ...bookSample, creditCard: { cardNumber: 'abc' } });
    expect(stripped).not.toHaveProperty('creditCard');
    expect(stripped).toMatchObject({ bookingId: 'MMT-0001' });
    expect(stripCardData(null)).toBeNull();
  });
});
