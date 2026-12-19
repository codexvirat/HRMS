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

/** Largest add-on/discount a rate plan may carry, in the property currency. */
const MAX_ADJUSTMENT = 1_000_000;

/**
 * Saves the Aiosell mapping for every room type in the form: the room code
 * (`roomCode:<id>`) and its rate plans — parallel lists `planCode:<id>` /
 * `planAdj:<id>` (code + fixed add-on, negative for a discount). Codes are
 * unique per hotel in Aiosell, so a code may appear only once. Pushes
 * inventory and rates for every type whose mapping changed.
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
    select: {
      id: true,
      name: true,
      cmRoomCode: true,
      ratePlans: { select: { code: true, adjustment: true }, orderBy: { code: 'asc' } },
    },
  });

  const fieldErrors: Record<string, string[]> = {};
  const next = roomTypes.map((rt) => {
    const room = codeSchema.safeParse(formData.get(`roomCode:${rt.id}`) ?? rt.cmRoomCode ?? '');
    if (!room.success) fieldErrors[`roomCode:${rt.id}`] = [room.error.issues[0].message];

    const codes = formData.getAll(`planCode:${rt.id}`).map((v) => String(v));
    const adjs = formData.getAll(`planAdj:${rt.id}`).map((v) => String(v).trim());
    const plans: { code: string; adjustment: number }[] = [];
    codes.forEach((raw, i) => {
      const code = codeSchema.safeParse(raw);
      const adjRaw = adjs[i] ?? '';
      const adjustment = adjRaw === '' ? 0 : Number(adjRaw);
      if (!code.success) {
        fieldErrors[`planCode:${rt.id}:${i}`] = [code.error.issues[0].message];
        return;
      }
      if (!code.data) return; // blank row = ignored
      if (!Number.isFinite(adjustment) || Math.abs(adjustment) > MAX_ADJUSTMENT) {
        fieldErrors[`planAdj:${rt.id}:${i}`] = ['Enter an amount, e.g. 500 or -300'];
        return;
      }
      plans.push({ code: code.data, adjustment: Math.round(adjustment * 100) / 100 });
    });

    const nextRoomCode = room.success ? room.data || null : rt.cmRoomCode;
    if (plans.length > 0 && !nextRoomCode) {
      fieldErrors[`roomCode:${rt.id}`] = ['Rate plans need a room code'];
    }
    return { ...rt, nextRoomCode, nextPlans: plans };
  });

  const roomCodeOwner = new Map<string, string>();
  const planCodeOwner = new Map<string, string>();
  for (const rt of next) {
    if (rt.nextRoomCode) {
      const key = rt.nextRoomCode.toUpperCase();
      if (roomCodeOwner.has(key)) {
        fieldErrors[`roomCode:${rt.id}`] = [`Same code as ${roomCodeOwner.get(key)}`];
      }
      roomCodeOwner.set(key, rt.name);
    }
    rt.nextPlans.forEach((plan, i) => {
      const key = plan.code.toUpperCase();
      if (planCodeOwner.has(key)) {
        fieldErrors[`planCode:${rt.id}:${i}`] = [`Already used by ${planCodeOwner.get(key)}`];
      }
      planCodeOwner.set(key, rt.name);
    });
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, error: 'Please fix the highlighted codes.', fieldErrors };
  }

  const signature = (roomCode: string | null, plans: { code: string; adjustment: number }[]) =>
    JSON.stringify([
      roomCode,
      [...plans].sort((a, b) => a.code.localeCompare(b.code)).map((p) => [p.code, p.adjustment]),
    ]);
  const changed = next.filter(
    (rt) =>
      signature(
        rt.cmRoomCode,
        rt.ratePlans.map((p) => ({ code: p.code, adjustment: Number(p.adjustment) })),
      ) !== signature(rt.nextRoomCode, rt.nextPlans),
  );

  if (changed.length > 0) {
    await prisma.$transaction([
      // Delete first so a code can move from one room type to another.
      prisma.roomTypeRatePlan.deleteMany({
        where: { organizationId, roomTypeId: { in: changed.map((rt) => rt.id) } },
      }),
      ...changed.map((rt) =>
        prisma.roomType.update({
          where: { id: rt.id },
          data: { cmRoomCode: rt.nextRoomCode },
        }),
      ),
      prisma.roomTypeRatePlan.createMany({
        data: changed.flatMap((rt) =>
          rt.nextPlans.map((plan) => ({
            organizationId,
            roomTypeId: rt.id,
            code: plan.code,
            adjustment: plan.adjustment,
          })),
        ),
      }),
    ]);
  }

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
      ...(kind === 'rates' ? { ratePlans: { some: {} } } : {}),
    },
    select: { id: true },
  });
  if (roomTypes.length === 0) {
    return {
      success: false,
      error:
        kind === 'rates'
          ? 'No room type has both a room code and a rate plan yet.'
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
