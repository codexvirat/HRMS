import { z } from 'zod';

export const AIOSELL_DEFAULT_BASE_URL = 'https://live.aiosell.com';

/**
 * Shape of ChannelConnection.credentials for channel = AIOSELL. Every
 * per-hotel value lives here, not in env. Never log this object — use
 * redactCredentials() / the sync log's stripping instead.
 */
export const aiosellCredentialsSchema = z.object({
  // Aiosell hotel code (sandbox: "SANDBOX-PMS").
  hotelCode: z.string().trim().min(1, 'Hotel code is required').max(100),
  // Path segment in Aiosell URLs, e.g. /api/v2/cm/update/{partnerSlug}.
  partnerSlug: z
    .string()
    .trim()
    .min(1, 'Partner slug is required')
    .max(100)
    .regex(/^[A-Za-z0-9._-]+$/, 'Letters, digits, dot, dash and underscore only'),
  baseUrl: z
    .string()
    .trim()
    .url('Must be a URL')
    .refine((url) => url.startsWith('https://'), 'Must be an https:// URL')
    .transform((url) => url.replace(/\/+$/, ''))
    .default(AIOSELL_DEFAULT_BASE_URL),
  // TODO(aiosell §9.1): Aiosell's public docs show no auth on PMS → Aiosell
  // calls. Kept optional until they confirm the header name / scheme.
  apiToken: z.string().trim().max(500).optional(),
  // Random secret WE generate (32+ bytes, base64url) and embed in the
  // webhook URL we give Aiosell: /api/webhooks/aiosell/{webhookSecret}.
  webhookSecret: z.string().min(32, 'Webhook secret must be at least 32 characters'),
});

export type AiosellCredentials = z.infer<typeof aiosellCredentialsSchema>;

/** Same object with every secret masked — safe for logs and the UI. */
export function redactCredentials(credentials: Partial<AiosellCredentials>) {
  return {
    ...credentials,
    apiToken: credentials.apiToken ? '••••' : undefined,
    webhookSecret: credentials.webhookSecret ? '••••' : undefined,
  };
}
