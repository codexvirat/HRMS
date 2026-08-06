import type { NextRequest } from 'next/server';
import { z } from 'zod';

import { hashApiKey } from '@/features/admin/data/api-key-hash';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { fail, ok } from '@/lib/api-response';

// Generic inbound webhook any vendor's IoT gateway (biometric reader, door
// lock, ...) can POST to — authenticated with the exact same ApiKey
// mechanism as /api/v1/ping (hashApiKey + ApiKey.keyHash lookup), not a
// second auth scheme. No vendor-specific parsing: `source`/`eventType` are
// free text and `payload` is opaque JSON, matching the phase spec's
// "generic inbound webhook" scope — no fake "biometric SDK" here.
//
// Usage: `curl -X POST https://<host>/api/v1/iot/events \
//   -H "Authorization: Bearer hrms_live_..." \
//   -H "Content-Type: application/json" \
//   -d '{"source":"biometric-reader-1","eventType":"check_in","payload":{"employeeId":"emp_123"}}'`
const iotEventSchema = z.object({
  source: z.string().trim().min(1).max(150),
  eventType: z.string().trim().min(1).max(150),
  payload: z.record(z.string(), z.unknown()),
});

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return fail('UNAUTHORIZED', 'Missing or malformed Authorization header', undefined, 401);
  }

  const plaintextKey = authHeader.slice('Bearer '.length).trim();
  if (!plaintextKey) {
    return fail('UNAUTHORIZED', 'Missing API key', undefined, 401);
  }

  const keyHash = hashApiKey(plaintextKey);
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash },
    include: { organization: { select: { id: true, status: true } } },
  });

  if (!apiKey || apiKey.revokedAt) {
    return fail('UNAUTHORIZED', 'Invalid or revoked API key', undefined, 401);
  }
  if (apiKey.organization.status === 'SUSPENDED' || apiKey.organization.status === 'CANCELLED') {
    return fail('FORBIDDEN', 'This organization is not active', undefined, 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail('BAD_REQUEST', 'Malformed JSON body', undefined, 400);
  }

  const parsed = iotEventSchema.safeParse(body);
  if (!parsed.success) {
    return fail('BAD_REQUEST', 'Invalid event payload', parsed.error.flatten().fieldErrors, 400);
  }

  await prisma.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  const event = await prisma.iotEventLog.create({
    data: {
      organizationId: apiKey.organization.id,
      source: parsed.data.source,
      eventType: parsed.data.eventType,
      // Already validated as a plain JSON object by iotEventSchema (parsed
      // from request.json()), so it's genuinely JSON-safe — the cast only
      // bridges zod's z.record(z.unknown()) type to Prisma's recursive
      // InputJsonValue union, which TypeScript can't infer automatically.
      payload: parsed.data.payload as Prisma.InputJsonValue,
    },
  });

  return ok({ id: event.id, receivedAt: event.receivedAt }, { status: 201 });
}
