import { createHash, randomBytes } from 'node:crypto';

// No hashing utility exists elsewhere in src/core/infrastructure/auth — Better
// Auth hashes passwords internally but doesn't expose that primitive for
// arbitrary secrets. API keys are our own bearer credential, so they get
// their own pure hash: sha256 over the plaintext, hex-encoded. sha256 (not a
// slow password hash like bcrypt/scrypt) is the right tradeoff here because
// the "password" is a 192-bit random secret, not a human-memorable string —
// there's no brute-force risk to slow down, only a lookup-by-hash to keep
// fast on every API request.
const KEY_PREFIX = 'hrms_live_';
const SECRET_BYTES = 24;
// Characters of the random secret shown after the prefix, purely so a user
// can visually tell two keys apart in a list — never enough to reconstruct
// the key.
const VISIBLE_SECRET_CHARS = 4;

export interface GeneratedApiKey {
  /** Full plaintext key — must be shown to the user exactly once and never persisted. */
  plaintext: string;
  /** Short, safe-to-store-and-display prefix, e.g. "hrms_live_ab12". */
  keyPrefix: string;
  /** sha256 hex digest of the plaintext — what actually gets persisted as ApiKey.keyHash. */
  keyHash: string;
}

/** sha256(plaintext), hex-encoded. Pure — same input always produces the same output. */
export function hashApiKey(plaintext: string): string {
  return createHash('sha256').update(plaintext, 'utf8').digest('hex');
}

/** Generates a new random API key and its derived, storable fields. */
export function generateApiKey(): GeneratedApiKey {
  const secret = randomBytes(SECRET_BYTES).toString('hex');
  const plaintext = `${KEY_PREFIX}${secret}`;
  return {
    plaintext,
    keyPrefix: plaintext.slice(0, KEY_PREFIX.length + VISIBLE_SECRET_CHARS),
    keyHash: hashApiKey(plaintext),
  };
}
