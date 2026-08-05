import { describe, expect, it } from 'vitest';

import { contactFormSchema } from './contact.schema';

describe('contactFormSchema', () => {
  it('accepts a valid submission', () => {
    const result = contactFormSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      company: 'Acme Hotels',
      message: 'We would like to learn more about the platform.',
      website: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const result = contactFormSchema.safeParse({
      name: 'Jane Doe',
      email: 'not-an-email',
      message: 'We would like to learn more about the platform.',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a too-short message', () => {
    const result = contactFormSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      message: 'Hi',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a filled-in honeypot field', () => {
    const result = contactFormSchema.safeParse({
      name: 'Jane Doe',
      email: 'jane@example.com',
      message: 'We would like to learn more about the platform.',
      website: 'https://spambot.example',
    });
    expect(result.success).toBe(false);
  });
});
