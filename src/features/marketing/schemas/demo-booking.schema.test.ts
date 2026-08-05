import { describe, expect, it } from 'vitest';

import { demoBookingSchema } from './demo-booking.schema';

describe('demoBookingSchema', () => {
  it('accepts a minimal valid submission', () => {
    const result = demoBookingSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
    });
    expect(result.success).toBe(true);
  });

  it('accepts a full valid submission', () => {
    const result = demoBookingSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      company: 'Acme Hotels',
      phone: '+1 415 555 0100',
      notes: 'Interested in the Growth plan.',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an invalid phone number', () => {
    const result = demoBookingSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      phone: 'abc',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a filled-in honeypot field', () => {
    const result = demoBookingSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      website: 'https://spambot.example',
    });
    expect(result.success).toBe(false);
  });
});
