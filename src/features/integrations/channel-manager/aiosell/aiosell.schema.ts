import { z } from 'zod';

export const AIOSELL_PROVIDER = 'AIOSELL';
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

// ---------------------------------------------------------------------------
// Inbound: reservation webhook (Aiosell → PMS)
//
// Deliberately lenient: every object is `.loose()` (zod 4's passthrough) so
// unknown fields survive into the stored raw payload, and only action,
// hotelCode and bookingId are required. Everything else is validated where
// it's used (the mapper), so a surprising-but-harmless payload doesn't get
// rejected wholesale.
// TODO(aiosell §9.5): confirm exact `guest` field names and the `prices[]`
// date field against a real sandbox payload (keep it in __fixtures__/).
// ---------------------------------------------------------------------------

const optionalString = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .optional()
  .nullable();

const optionalNumber = z
  .union([z.number(), z.string()])
  .transform((v) => (v === '' ? undefined : Number(v)))
  .pipe(z.number().finite().optional())
  .optional()
  .nullable();

const lenientBoolean = z
  .union([z.boolean(), z.string(), z.number()])
  .transform((v) => v === true || v === 1 || String(v).toLowerCase() === 'true' || v === '1')
  .optional()
  .nullable();

export const aiosellActionSchema = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(z.enum(['book', 'modify', 'cancel']));

export type AiosellAction = z.infer<typeof aiosellActionSchema>;

export const aiosellAmountSchema = z
  .object({
    amountBeforeTax: optionalNumber,
    tax: optionalNumber,
    amountAfterTax: optionalNumber,
    currency: optionalString,
  })
  .loose();

export const aiosellGuestSchema = z
  .object({
    firstName: optionalString,
    lastName: optionalString,
    email: optionalString,
    phone: optionalString,
  })
  .loose();

export const aiosellPriceSchema = z
  .object({
    date: optionalString,
    sellRate: optionalNumber,
  })
  .loose();

export const aiosellRoomSchema = z
  .object({
    roomCode: optionalString,
    rateplanCode: optionalString,
    guestName: optionalString,
    occupancy: z
      .object({ adults: optionalNumber, children: optionalNumber })
      .loose()
      .optional()
      .nullable(),
    prices: z.array(aiosellPriceSchema).optional().nullable(),
  })
  .loose();

export const aiosellReservationWebhookSchema = z
  .object({
    action: aiosellActionSchema,
    hotelCode: z
      .union([z.string(), z.number()])
      .transform((v) => String(v).trim())
      .pipe(z.string().min(1)),
    bookingId: z
      .union([z.string(), z.number()])
      .transform((v) => String(v).trim())
      .pipe(z.string().min(1)),
    channel: optionalString,
    cmBookingId: optionalString,
    bookedOn: optionalString,
    checkin: optionalString,
    checkout: optionalString,
    segment: optionalString,
    specialRequests: optionalString,
    pah: lenientBoolean,
    amount: aiosellAmountSchema.optional().nullable(),
    guest: aiosellGuestSchema.optional().nullable(),
    rooms: z.array(aiosellRoomSchema).optional().nullable(),
  })
  .loose();

export type AiosellReservationWebhook = z.infer<typeof aiosellReservationWebhookSchema>;
export type AiosellRoom = z.infer<typeof aiosellRoomSchema>;

/** The exact acknowledgement bodies Aiosell expects back from the webhook. */
export const AIOSELL_ACK_MESSAGES: Record<AiosellAction, string> = {
  book: 'Reservation Updated Successfully',
  modify: 'Reservation Modified Successfully',
  cancel: 'Reservation Cancelled Successfully',
};

// ---------------------------------------------------------------------------
// Outbound: PMS → Aiosell payloads
// ---------------------------------------------------------------------------

export interface AiosellInventoryUpdate {
  startDate: string;
  endDate: string;
  rooms: { roomCode: string; available: number }[];
}

export interface AiosellInventoryPush {
  hotelCode: string;
  updates: AiosellInventoryUpdate[];
}

export interface AiosellRateUpdate {
  startDate: string;
  endDate: string;
  rates: { roomCode: string; rateplanCode: string; rate: number }[];
}

export interface AiosellRatesPush {
  hotelCode: string;
  updates: AiosellRateUpdate[];
}

export interface AiosellNoShowPush {
  hotelId: string;
  bookingId: string;
  partner: string;
}

export type AiosellDataType = 'reservation' | 'inventory' | 'rates';
