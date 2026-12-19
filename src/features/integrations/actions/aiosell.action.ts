'use server';

import { randomBytes } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { canManageOrgSettings } from '@/features/admin/data/permissions';
import { addDays, toDateOnly } from '@/features/pms/data/stay-dates';

import {
  AIOSELL_DEFAULT_BASE_URL,
  aiosellCredentialsSchema,
} from '../channel-manager/aiosell/aiosell.schema';
import {
  getAiosellContext,
  pushInventoryForRange,
  pushRatesForRange,
  SYNC_HORIZON_DAYS,
} from '../channel-manager/sync';
import { webhookUrlFor } from '../data/aiosell';
import type { ActionResult } from './action-result';

const CHANNELS_PATH = '/integrations/channels';

export interface WebhookUrlResult extends ActionResult {
  webhookUrl?: string;
}

async function requireOwnerOrAdmin(): Promise<
  { organizationId: string } | { error: ActionResult }
> {
  const organizationId = await requireActiveOrganizationId();
  if (!(await canManageOrgSettings(organizationId))) {
    return {
      error: { success: false, error: 'Only owners and admins can manage the channel manager.' },
    };
  }
  return { organizationId };
}

async function getConnection(organizationId: string) {
  return prisma.channelConnection.findFirst({
    where: { organizationId, channel: 'AIOSELL' },
  });
}

function storedCredentials(json: unknown): Record<string, unknown> {
  return json && typeof json === 'object' && !Array.isArray(json)
    ? { ...(json as Record<string, unknown>) }
    : {};
}

function newWebhookSecret(): string {
  return randomBytes(32).toString('base64url');
}

const settingsFormSchema = z.object({
  hotelCode: z.string(),
  partnerSlug: z.string(),
  baseUrl: z.string().trim(),
  username: z.string().trim(),
  password: z.string(),
});

/**
 * Saves Aiosell credentials. A blank password keeps the stored one; a
 * webhook secret is generated automatically on first save. Valid
 * credentials mark the connection CONNECTED, which turns on real-time sync.
 */
export async function saveAiosellSettings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const auth = await requireOwnerOrAdmin();
  if ('error' in auth) return auth.error;
  const { organizationId } = auth;

  const connection = await getConnection(organizationId);
  if (!connection) return { success: false, error: 'Add the Aiosell channel first.' };

  const form = settingsFormSchema.parse({
    hotelCode: formData.get('hotelCode') ?? '',
    partnerSlug: formData.get('partnerSlug') ?? '',
    baseUrl: formData.get('baseUrl') ?? '',
    username: formData.get('username') ?? '',
    password: formData.get('password') ?? '',
  });
  const existing = storedCredentials(connection.credentials);

  const parsed = aiosellCredentialsSchema.safeParse({
    hotelCode: form.hotelCode,
    partnerSlug: form.partnerSlug,
    baseUrl: form.baseUrl || AIOSELL_DEFAULT_BASE_URL,
    username: form.username,
    password: form.password || (typeof existing.password === 'string' ? existing.password : ''),
    webhookSecret:
      typeof existing.webhookSecret === 'string' ? existing.webhookSecret : newWebhookSecret(),
    verifyWebhookAuth: formData.get('verifyWebhookAuth') === 'on',
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  // Another org already using this hotel code would make webhook routing ambiguous.
  const clash = await prisma.channelConnection.findFirst({
    where: {
      channel: 'AIOSELL',
      id: { not: connection.id },
      credentials: { path: ['hotelCode'], equals: parsed.data.hotelCode },
    },
    select: { id: true },
  });
  if (clash) {
    return {
      success: false,
      error: 'This Aiosell hotel code is already connected to another organization.',
      fieldErrors: { hotelCode: ['Already in use.'] },
    };
  }

  await prisma.channelConnection.update({
    where: { id: connection.id },
    data: {
      credentials: parsed.data as unknown as Prisma.InputJsonValue,
      status: 'CONNECTED',
      lastSyncNote: 'Aiosell credentials saved.',
    },
  });

  revalidatePath(CHANNELS_PATH);
  return { success: true };
}

/**
 * Generates (or rotates) the secret embedded in the webhook URL and returns
 * the full URL — the only time it is shown in full. The old URL stops
 * working immediately, so give Aiosell the new one right away.
 */
export async function generateAiosellWebhookUrl(): Promise<WebhookUrlResult> {
  const auth = await requireOwnerOrAdmin();
  if ('error' in auth) return auth.error;
  const connection = await getConnection(auth.organizationId);
  if (!connection) return { success: false, error: 'Add the Aiosell channel first.' };

  const secret = newWebhookSecret();
  await prisma.channelConnection.update({
    where: { id: connection.id },
    data: {
      credentials: {
        ...storedCredentials(connection.credentials),
        webhookSecret: secret,
      } as Prisma.InputJsonValue,
    },
  });

  revalidatePath(CHANNELS_PATH);
  return { success: true, webhookUrl: webhookUrlFor(secret) };
}

const codeSchema = z
  .string()
  .trim()
  .max(50, 'At most 50 characters')
  .regex(/^[A-Za-z0-9._-]*$/, 'Letters, digits, dot, dash and underscore only');

/**
 * Saves cmRoomCode / cmRatePlanCode for every room type in the form
 * (fields `roomCode:<id>` and `ratePlanCode:<id>`), then pushes inventory
 * and rates for the types whose mapping changed.
 */
export async function saveAiosellRoomMappings(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const auth = await requireOwnerOrAdmin();
  if ('error' in auth) return auth.error;
  const { organizationId } = auth;

  const roomTypes = await prisma.roomType.findMany({
    where: { organizationId },
    select: { id: true, name: true, cmRoomCode: true, cmRatePlanCode: true },
  });

  const fieldErrors: Record<string, string[]> = {};
  const next = roomTypes.map((rt) => {
    const room = codeSchema.safeParse(formData.get(`roomCode:${rt.id}`) ?? rt.cmRoomCode ?? '');
    const plan = codeSchema.safeParse(
      formData.get(`ratePlanCode:${rt.id}`) ?? rt.cmRatePlanCode ?? '',
    );
    if (!room.success) fieldErrors[`roomCode:${rt.id}`] = [room.error.issues[0].message];
    if (!plan.success) fieldErrors[`ratePlanCode:${rt.id}`] = [plan.error.issues[0].message];
    return {
      ...rt,
      nextRoomCode: room.success ? room.data || null : rt.cmRoomCode,
      nextPlanCode: plan.success ? plan.data || null : rt.cmRatePlanCode,
    };
  });

  const seen = new Map<string, string>();
  for (const rt of next) {
    if (!rt.nextRoomCode) continue;
    const key = rt.nextRoomCode.toUpperCase();
    if (seen.has(key)) {
      fieldErrors[`roomCode:${rt.id}`] = [`Same code as ${seen.get(key)}`];
    }
    seen.set(key, rt.name);
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, error: 'Please fix the highlighted codes.', fieldErrors };
  }

  const changed = next.filter(
    (rt) => rt.nextRoomCode !== rt.cmRoomCode || rt.nextPlanCode !== rt.cmRatePlanCode,
  );
  await prisma.$transaction(
    changed.map((rt) =>
      prisma.roomType.update({
        where: { id: rt.id },
        data: { cmRoomCode: rt.nextRoomCode, cmRatePlanCode: rt.nextPlanCode },
      }),
    ),
  );

  const toPush = changed.filter((rt) => rt.nextRoomCode).map((rt) => rt.id);
  if (toPush.length > 0) {
    after(async () => {
      const from = toDateOnly(new Date());
      const to = addDays(from, SYNC_HORIZON_DAYS);
      await pushInventoryForRange(organizationId, toPush, from, to);
      await pushRatesForRange(organizationId, toPush, from, to);
    });
  }

  revalidatePath(CHANNELS_PATH);
  revalidatePath('/pms/room-types');
  return { success: true };
}

export interface TestConnectionResult extends ActionResult {
  /** Room code → its rate plan codes, as configured in Aiosell. */
  roomCodes?: { roomCode: string; ratePlanCodes: string[] }[];
}

/**
 * "Test connection": GET property_details with the saved credentials. On
 * success also returns the hotel's Aiosell room / rate plan codes — exactly
 * the values the room mapping table needs.
 */
export async function testAiosellConnection(): Promise<TestConnectionResult> {
  const auth = await requireOwnerOrAdmin();
  if ('error' in auth) return auth.error;
  const ctx = await getAiosellContext(auth.organizationId, { requireConnected: false });
  if (!ctx) return { success: false, error: 'Save valid Aiosell credentials first.' };

  const result = await ctx.client.getPropertyDetails();
  await prisma.channelConnection.update({
    where: { id: ctx.connectionId },
    data: {
      lastSyncAt: new Date(),
      lastSyncNote: result.success
        ? 'Test connection succeeded.'
        : `Test connection failed: ${result.error ?? 'unknown error'}`.slice(0, 500),
    },
  });
  revalidatePath(CHANNELS_PATH);
  if (!result.success) {
    return { success: false, error: `Aiosell: ${result.error ?? 'request failed'}` };
  }
  const rooms = (result.data as { rooms?: unknown } | null)?.rooms;
  const roomCodes = Array.isArray(rooms)
    ? rooms.flatMap((room) => {
        const r = room as { room_id?: unknown; rateplans?: unknown };
        if (typeof r.room_id !== 'string') return [];
        const plans = Array.isArray(r.rateplans)
          ? r.rateplans
              .map((p) => (p as { rateplan_id?: unknown }).rateplan_id)
              .filter((id): id is string => typeof id === 'string')
          : [];
        return [{ roomCode: r.room_id, ratePlanCodes: plans }];
      })
    : [];
  return { success: true, roomCodes };
}

async function pushNow(kind: 'inventory' | 'rates'): Promise<ActionResult> {
  const auth = await requireOwnerOrAdmin();
  if ('error' in auth) return auth.error;
  const { organizationId } = auth;
  const ctx = await getAiosellContext(organizationId);
  if (!ctx) return { success: false, error: 'Aiosell is not connected — save credentials first.' };

  const roomTypes = await prisma.roomType.findMany({
    where: {
      organizationId,
      cmRoomCode: { not: null },
      ...(kind === 'rates' ? { cmRatePlanCode: { not: null } } : {}),
    },
    select: { id: true },
  });
  if (roomTypes.length === 0) {
    return {
      success: false,
      error:
        kind === 'rates'
          ? 'No room type has both a room code and a rate plan code.'
          : 'No room type has a room code yet.',
    };
  }

  const from = toDateOnly(new Date());
  const to = addDays(from, SYNC_HORIZON_DAYS);
  const ids = roomTypes.map((rt) => rt.id);
  const result =
    kind === 'inventory'
      ? await pushInventoryForRange(organizationId, ids, from, to, { ctx })
      : await pushRatesForRange(organizationId, ids, from, to, { ctx });

  revalidatePath(CHANNELS_PATH);
  if (!result) return { success: false, error: 'Nothing was pushed.' };
  return result.success
    ? { success: true }
    : { success: false, error: `Aiosell: ${result.error ?? 'request failed'}` };
}

export async function pushAiosellInventoryNow(): Promise<ActionResult> {
  return pushNow('inventory');
}

export async function pushAiosellRatesNow(): Promise<ActionResult> {
  return pushNow('rates');
}
