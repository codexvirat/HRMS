import { prisma } from '@/core/infrastructure/db/prisma';
import type { Prisma } from '@/generated/prisma/client';

// Waiting on the advisory lock counts against the interactive transaction's
// timeout, so give it room beyond Prisma's 5s default: an OTA webhook and a
// front-desk booking racing for the same type should queue, not fail.
const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

/**
 * Runs fn inside an interactive transaction holding a Postgres
 * transaction-scoped advisory lock per (organizationId, roomTypeId). Every
 * inventory-changing write (create / modify / reassign a reservation) goes
 * through this so "check availability, then insert" is atomic per room type.
 *
 * Several types (e.g. an OTA modification that moves a booking to another
 * type) are locked in sorted order so two callers can never deadlock. The
 * lock is released automatically on commit or rollback.
 */
export async function withRoomTypeLocks<T>(
  organizationId: string,
  roomTypeIds: string[],
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const keys = [...new Set(roomTypeIds)].sort().map((id) => `${organizationId}:${id}`);
  return prisma.$transaction(async (tx) => {
    for (const key of keys) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    }
    return fn(tx);
  }, TX_OPTIONS);
}

export function withRoomTypeLock<T>(
  organizationId: string,
  roomTypeId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withRoomTypeLocks(organizationId, [roomTypeId], fn);
}
