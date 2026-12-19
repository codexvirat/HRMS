import { prisma } from '@/core/infrastructure/db/prisma';
import { env } from '@/lib/env';

import { AIOSELL_DEFAULT_BASE_URL } from '../channel-manager/aiosell/aiosell.schema';

export function webhookUrlFor(secret: string): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '')}/api/webhooks/aiosell/${secret}`;
}

/** Recursively masks values under secret-looking keys before showing JSON in the UI. */
export function stripSecrets(value: unknown, depth = 0): unknown {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => stripSecrets(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, v]) => [
      key,
      /secret|token|password|api[-_]?key|authorization|credit[-_]?card|card[-_]?number|cvv/i.test(
        key,
      )
        ? '••••'
        : stripSecrets(v, depth + 1),
    ]),
  );
}

export interface AiosellSetup {
  connectionId: string;
  status: string;
  hotelCode: string;
  partnerSlug: string;
  baseUrl: string;
  username: string;
  hasPassword: boolean;
  verifyWebhookAuth: boolean;
  /** Masked — the full URL is only ever shown right after generating it. */
  maskedWebhookUrl: string | null;
  roomTypes: {
    id: string;
    name: string;
    baseRate: number;
    cmRoomCode: string | null;
    ratePlans: { code: string; adjustment: number }[];
  }[];
}

export async function getAiosellSetup(organizationId: string): Promise<AiosellSetup | null> {
  const [connection, roomTypes] = await Promise.all([
    prisma.channelConnection.findFirst({ where: { organizationId, channel: 'AIOSELL' } }),
    prisma.roomType.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        baseRate: true,
        cmRoomCode: true,
        ratePlans: { select: { code: true, adjustment: true }, orderBy: { code: 'asc' } },
      },
    }),
  ]);
  if (!connection) return null;

  const creds = (connection.credentials ?? {}) as Record<string, unknown>;
  const str = (key: string) => (typeof creds[key] === 'string' ? (creds[key] as string) : '');
  const secret = str('webhookSecret');
  return {
    connectionId: connection.id,
    status: connection.status,
    hotelCode: str('hotelCode'),
    partnerSlug: str('partnerSlug'),
    baseUrl: str('baseUrl') || AIOSELL_DEFAULT_BASE_URL,
    username: str('username'),
    hasPassword: Boolean(str('password')),
    verifyWebhookAuth: creds.verifyWebhookAuth === true,
    maskedWebhookUrl: secret ? webhookUrlFor(`${secret.slice(0, 4)}••••••••`) : null,
    roomTypes: roomTypes.map((rt) => ({
      ...rt,
      baseRate: Number(rt.baseRate),
      ratePlans: rt.ratePlans.map((p) => ({ code: p.code, adjustment: Number(p.adjustment) })),
    })),
  };
}

export interface ChannelActivityRow {
  id: string;
  at: Date;
  direction: 'OUT' | 'IN';
  kind: string;
  success: boolean;
  summary: string;
  detail: unknown;
}

/** Latest 50 outbound pushes and inbound webhooks, newest first, secrets stripped. */
export async function getAiosellActivity(organizationId: string): Promise<ChannelActivityRow[]> {
  const [logs, events] = await Promise.all([
    prisma.channelSyncLog.findMany({
      where: { organizationId, provider: 'AIOSELL' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.channelWebhookEvent.findMany({
      where: { organizationId, provider: 'AIOSELL' },
      orderBy: { receivedAt: 'desc' },
      take: 50,
    }),
  ]);

  const rows: ChannelActivityRow[] = [
    ...logs.map((log) => ({
      id: `log-${log.id}`,
      at: log.createdAt,
      direction: 'OUT' as const,
      kind: log.kind,
      success: log.success,
      summary: log.error ?? 'OK',
      detail: stripSecrets({ request: log.request, response: log.response }),
    })),
    ...events.map((event) => ({
      id: `evt-${event.id}`,
      at: event.receivedAt,
      direction: 'IN' as const,
      kind: `WEBHOOK ${event.action.toUpperCase()}`,
      success: event.status === 'PROCESSED',
      summary: `${event.externalId} · ${event.status}${event.error ? ` — ${event.error}` : ''}`,
      detail: stripSecrets(event.payload),
    })),
  ];
  return rows.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 50);
}
