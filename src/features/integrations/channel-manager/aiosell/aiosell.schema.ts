import { z } from 'zod';

export const AIOSELL_PROVIDER = 'AIOSELL';
export const AIOSELL_DEFAULT_BASE_URL = 'https://live.aiosell.com';

/**
 * Shape of ChannelConnection.credentials for channel = AIOSELL. Every
 * per-hotel value lives here, not in env. Never log this object — use
 * redactCredentials() / the sync log's stripping instead.
 */
export const aiosellCredentialsSchema = z.object({
  // Aiosell hotel code (sandbox: "sandbox-pms").
  hotelCode: z.string().trim().min(1, 'Hotel code is required').max(100),
  // The {pms} path segment / partnerId Aiosell assigned this PMS, e.g.
  // /api/v2/cm/update/{partnerSlug}. Sandbox: "sample-pms".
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
  // HTTP Basic credentials Aiosell issues to the PMS partner; every PMS →
  // Aiosell call sends `Authorization: Basic base64(username:password)`
  // (apidocs.aiosell.com). Aiosell shares separate sandbox API credentials;
  // `sandboxpms` is only the sandbox web-UI login.
  username: z.string().trim().min(1, 'Username is required').max(200),
  password: z.string().min(1, 'Password is required').max(500),
  // Random secret WE generate (32+ bytes, base64url) and embed in the
  // webhook URL we give Aiosell: /api/webhooks/aiosell/{webhookSecret}.
  webhookSecret: z.string().min(32, 'Webhook secret must be at least 32 characters'),
  // Aiosell's docs: webhook deliveries carry `Authorization: Basic …` that the
  // PMS should validate. Opt-in until the sandbox confirms they use the same
  // username/password as above — a wrong guess would 401 real bookings.
  verifyWebhookAuth: z.boolean().default(false),
});

export type AiosellCredentials = z.infer<typeof aiosellCredentialsSchema>;

/** Same object with every secret masked — safe for logs and the UI. */
export function redactCredentials(credentials: Partial<AiosellCredentials>) {
  return {
    ...credentials,
    password: credentials.password ? '••••' : undefined,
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
// Field names match apidocs.aiosell.com. Every guest.* field is optional
// (OTAs mask or withhold them). Payloads may also carry `amount.commission`
// / `tcs` / `tds` (kept via passthrough) and an AES-encrypted `creditCard`
// block, which is never stored — see stripCardData().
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

/** Channels Aiosell's no-show API supports. `gommt` = MakeMyTrip & Goibibo. */
export type AiosellNoShowChannel = 'booking.com' | 'gommt';

export interface AiosellNoShowPush {
  hotelCode: string;
  bookingId: string;
  channel: AiosellNoShowChannel;
}

/**
 * Removes the OTA-shared card block (`creditCard`, AES-encrypted) before a
 * payload is stored or shown. This PMS doesn't collect OTA payments (out of
 * scope), so card data is never persisted — not even encrypted.
 */
export function stripCardData(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
  const { creditCard: _card, ...rest } = payload as Record<string, unknown>;
  void _card;
  return rest;
}

export type AiosellDataType = 'reservation' | 'inventory' | 'rates';
