import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

import type { KotSyncInput, RunningOrderSyncInput } from '../schemas/bill.schema';

/**
 * Applies counters' running-order changes. Last writer wins by the edit time
 * on the counter (clientUpdatedAt): an older edit arriving late (e.g. from
 * a counter that was offline) never overwrites a newer one. Closed orders
 * (SETTLED / DISCARDED) are never reopened.
 */
export async function pushRunningOrders(
  organizationId: string,
  orders: RunningOrderSyncInput[],
): Promise<{ applied: number; ignored: number }> {
  let applied = 0;
  let ignored = 0;
  for (const order of orders) {
    const incomingAt = new Date(order.clientUpdatedAt);
    const existing = await prisma.posRunningOrder.findUnique({
      where: { organizationId_clientId: { organizationId, clientId: order.clientId } },
      select: { status: true, clientUpdatedAt: true },
    });
    if (existing && (existing.status !== 'OPEN' || existing.clientUpdatedAt > incomingAt)) {
      ignored++;
      continue;
    }
    const device = order.deviceId
      ? await prisma.posBillingDevice.findFirst({
          where: { id: order.deviceId, organizationId },
          select: { id: true },
        })
      : null;
    const fields = {
      label: order.label,
      orderType: order.orderType,
      tableLabel: order.tableLabel || null,
      data: order.data as Prisma.InputJsonValue,
      status: order.status,
      clientUpdatedAt: incomingAt,
      deviceId: device?.id ?? null,
    };
    await prisma.posRunningOrder.upsert({
      where: { organizationId_clientId: { organizationId, clientId: order.clientId } },
      create: { organizationId, clientId: order.clientId, ...fields },
      update: fields,
    });
    applied++;
  }
  return { applied, ignored };
}

/** Every open running order across all counters (for the floor views). */
export async function listOpenRunningOrders(organizationId: string) {
  const rows = await prisma.posRunningOrder.findMany({
    where: { organizationId, status: 'OPEN' },
    orderBy: { createdAt: 'asc' },
  });
  return rows.map((r) => ({
    clientId: r.clientId,
    deviceId: r.deviceId,
    label: r.label,
    orderType: r.orderType,
    tableLabel: r.tableLabel,
    clientUpdatedAt: r.clientUpdatedAt.toISOString(),
    data: r.data,
  }));
}

/** Stores KOT tickets for the kitchen display. Idempotent on clientId. */
export async function recordKots(organizationId: string, kots: KotSyncInput[]) {
  if (kots.length === 0) return { created: 0 };
  const deviceIds = [
    ...new Set(kots.map((k) => k.deviceId).filter((d): d is string => Boolean(d))),
  ];
  const devices = await prisma.posBillingDevice.findMany({
    where: { organizationId, id: { in: deviceIds } },
    select: { id: true },
  });
  const known = new Set(devices.map((d) => d.id));
  // A ticket synced long after it was printed is history, not work to do.
  const staleBefore = Date.now() - 6 * 60 * 60 * 1000;
  const { count } = await prisma.posKot.createMany({
    data: kots.map((k) => ({
      organizationId,
      clientId: k.clientId,
      deviceId: k.deviceId && known.has(k.deviceId) ? k.deviceId : null,
      kotNumber: k.kotNumber,
      stationId: k.stationId ?? null,
      stationName: k.stationName,
      orderLabel: k.orderLabel,
      orderType: k.orderType,
      tableLabel: k.tableLabel || null,
      billNumber: k.billNumber ?? null,
      items: k.items as Prisma.InputJsonValue,
      sentAt: new Date(k.sentAt),
      status: new Date(k.sentAt).getTime() < staleBefore ? 'SERVED' : 'PENDING',
    })),
    skipDuplicates: true,
  });
  return { created: count };
}

export interface KitchenTicket {
  id: string;
  kotNumber: number;
  stationName: string;
  orderLabel: string;
  orderType: string;
  billNumber: string | null;
  status: 'PENDING' | 'PREPARING' | 'READY' | 'SERVED';
  sentAt: string;
  items: { name: string; variantName?: string | null; addons: string[]; quantity: number }[];
}

/** Tickets still being worked on (last 18 hours), oldest first. */
export async function getKitchenTickets(organizationId: string): Promise<KitchenTicket[]> {
  const since = new Date(Date.now() - 18 * 60 * 60 * 1000);
  const rows = await prisma.posKot.findMany({
    where: { organizationId, status: { not: 'SERVED' }, sentAt: { gte: since } },
    orderBy: { sentAt: 'asc' },
  });
  return rows.map((r) => ({
    id: r.id,
    kotNumber: r.kotNumber,
    stationName: r.stationName,
    orderLabel: r.orderLabel,
    orderType: r.orderType,
    billNumber: r.billNumber,
    status: r.status,
    sentAt: r.sentAt.toISOString(),
    items: r.items as KitchenTicket['items'],
  }));
}
