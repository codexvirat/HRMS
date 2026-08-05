import { describe, expect, it } from 'vitest';

import { generateApiKey, hashApiKey } from './api-key-hash';

describe('hashApiKey', () => {
  it('is deterministic for the same input', () => {
    expect(hashApiKey('hrms_live_abc123')).toBe(hashApiKey('hrms_live_abc123'));
  });

  it('produces different hashes for different input', () => {
    expect(hashApiKey('hrms_live_abc123')).not.toBe(hashApiKey('hrms_live_abc124'));
  });

  it('produces a 64-character hex digest (sha256)', () => {
    const hash = hashApiKey('anything');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('generateApiKey', () => {
  it('produces a plaintext key with the expected prefix', () => {
    const { plaintext } = generateApiKey();
    expect(plaintext.startsWith('hrms_live_')).toBe(true);
  });

  it('derives keyHash as hashApiKey(plaintext)', () => {
    const { plaintext, keyHash } = generateApiKey();
    expect(keyHash).toBe(hashApiKey(plaintext));
  });

  it('derives a keyPrefix that is a strict prefix of the plaintext, never the full key', () => {
    const { plaintext, keyPrefix } = generateApiKey();
    expect(plaintext.startsWith(keyPrefix)).toBe(true);
    expect(keyPrefix.length).toBeLessThan(plaintext.length);
  });

  it('generates unique plaintext keys across calls', () => {
    const a = generateApiKey();
    const b = generateApiKey();
    expect(a.plaintext).not.toBe(b.plaintext);
    expect(a.keyHash).not.toBe(b.keyHash);
  });
});
