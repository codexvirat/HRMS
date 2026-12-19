import { after, NextResponse, type NextRequest } from 'next/server';

import {
  findConnectionForWebhook,
  handleAiosellEvent,
} from '@/features/integrations/channel-manager/aiosell/aiosell.webhook';
import { aiosellReservationWebhookSchema } from '@/features/integrations/channel-manager/aiosell/aiosell.schema';
import { pushAffectedInventory } from '@/features/integrations/channel-manager/sync';
import { fail } from '@/lib/api-response';
import { env } from '@/lib/env';

function clientIp(request: NextRequest): string | null {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    null
  );
}

/**
 * Aiosell reservation webhook (book / modify / cancel), one URL per hotel.
 *
 * The URL itself is the credential: `/api/webhooks/aiosell/<webhookSecret>`,
 * where the secret is 32 random bytes generated in Integrations → Channels
 * and stored in the connection's credentials. It's compared in constant time
 * and must belong to the connection whose hotelCode matches the payload.
 * Optional AIOSELL_ALLOWED_IPS narrows it further.
 * Aiosell also sends `Authorization: Basic …`; when the connection's
 * "verify Basic auth" setting is on it must match the saved credentials.
 *
 * Responds with the exact body Aiosell expects:
 * `{ "success": true, "message": "Reservation Updated Successfully" }`.
 * Inventory is pushed back to Aiosell after the response is sent.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ secret: string }> },
) {
  const allowedIps = env.AIOSELL_ALLOWED_IPS?.split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (allowedIps && allowedIps.length > 0) {
    const ip = clientIp(request);
    if (!ip || !allowedIps.includes(ip)) {
      return fail('FORBIDDEN', 'Source IP not allowed', undefined, 403);
    }
  }

  const { secret } = await params;
  const rawBody = await request.text();

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return fail('BAD_REQUEST', 'Malformed JSON body', undefined, 400);
  }

  const hotelCode =
    body && typeof body === 'object'
      ? String((body as { hotelCode?: unknown }).hotelCode ?? '')
      : '';
  const connection = await findConnectionForWebhook(
    secret,
    hotelCode.trim(),
    request.headers.get('authorization'),
  );
  if (!connection) {
    return fail('UNAUTHORIZED', 'Unknown webhook URL or hotel code', undefined, 401);
  }

  const parsed = aiosellReservationWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        message: `Invalid payload: ${parsed.error.issues
          .map((i) => `${i.path.join('.') || '(root)'} ${i.message}`)
          .join('; ')}`,
      },
      { status: 400 },
    );
  }

  try {
    const outcome = await handleAiosellEvent(connection.organizationId, parsed.data, body);
    if (outcome.affected.length > 0) {
      after(() => pushAffectedInventory(connection.organizationId, outcome.affected));
    }
    return NextResponse.json({ success: outcome.success, message: outcome.message });
  } catch (error) {
    console.error('[aiosell webhook] processing failed', error);
    return NextResponse.json(
      { success: false, message: 'Internal error while processing reservation' },
      { status: 500 },
    );
  }
}
