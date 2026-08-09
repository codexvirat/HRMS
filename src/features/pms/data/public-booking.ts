import { prisma } from '@/core/infrastructure/db/prisma';

const ACTIVE_STATUSES = ['CONFIRMED', 'CHECKED_IN'] as const;

/** Public booking is off for a suspended/cancelled org — same status check every other public/paid feature uses. */
export async function getOrgBySlugForBooking(slug: string) {
  const org = await prisma.organization.findUnique({
    where: { slug },
    select: { id: true, name: true, status: true },
  });
  if (!org || org.status === 'SUSPENDED' || org.status === 'CANCELLED') {
    return null;
  }
  return org;
}

export interface BookableRoomType {
  id: string;
  name: string;
  description: string | null;
  baseRate: number;
  capacity: number;
  amenities: string[];
  availableCount: number;
}

/**
 * Batched version of getAvailableRooms (reservations.ts) across every room
 * type at once — a guest browsing the public booking page needs "what's
 * available" for all types in one query pass, not one query per type.
 */
export async function getAvailableRoomTypesForRange(
  organizationId: string,
  checkInDate: Date,
  checkOutDate: Date,
): Promise<BookableRoomType[]> {
  const [roomTypes, rooms] = await Promise.all([
    prisma.roomType.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
    prisma.room.findMany({ where: { organizationId, status: { not: 'OUT_OF_ORDER' } } }),
  ]);

  const conflicts = await prisma.reservation.findMany({
    where: {
      organizationId,
      roomId: { in: rooms.map((r) => r.id) },
      status: { in: [...ACTIVE_STATUSES] },
      checkInDate: { lt: checkOutDate },
      checkOutDate: { gt: checkInDate },
    },
    select: { roomId: true },
  });
  const blockedRoomIds = new Set(conflicts.map((c) => c.roomId));

  const availableCountByType = new Map<string, number>();
  for (const room of rooms) {
    if (blockedRoomIds.has(room.id)) continue;
    availableCountByType.set(room.roomTypeId, (availableCountByType.get(room.roomTypeId) ?? 0) + 1);
  }

  return roomTypes
    .map((rt) => ({
      id: rt.id,
      name: rt.name,
      description: rt.description,
      baseRate: Number(rt.baseRate),
      capacity: rt.capacity,
      amenities: rt.amenities,
      availableCount: availableCountByType.get(rt.id) ?? 0,
    }))
    .filter((rt) => rt.availableCount > 0);
}
