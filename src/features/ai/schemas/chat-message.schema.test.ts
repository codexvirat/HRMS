import { describe, expect, it } from 'vitest';

import { chatMessageSchema } from './chat-message.schema';

describe('chatMessageSchema', () => {
  it('accepts a normal message', () => {
    const result = chatMessageSchema.safeParse({ message: 'How is revenue trending?' });
    expect(result.success).toBe(true);
  });

  it('trims surrounding whitespace', () => {
    const result = chatMessageSchema.safeParse({ message: '  hello  ' });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.message).toBe('hello');
  });

  it('rejects an empty message', () => {
    const result = chatMessageSchema.safeParse({ message: '' });
    expect(result.success).toBe(false);
  });

  it('rejects a message that is only whitespace', () => {
    const result = chatMessageSchema.safeParse({ message: '   ' });
    expect(result.success).toBe(false);
  });

  it('rejects a message over 2000 characters', () => {
    const result = chatMessageSchema.safeParse({ message: 'a'.repeat(2001) });
    expect(result.success).toBe(false);
  });

  it('accepts a message at exactly the 2000 character limit', () => {
    const result = chatMessageSchema.safeParse({ message: 'a'.repeat(2000) });
    expect(result.success).toBe(true);
  });

  it('rejects a missing message field', () => {
    const result = chatMessageSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});
