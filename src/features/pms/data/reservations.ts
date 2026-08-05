import { prisma } from '@/core/infrastructure/db/prisma';

const ACTIVE_STATUSES = ['CONFIRMED', 'CHECKED_IN'] as const;

export function getReservations(organizationId: string) {
  return prisma.reservation.findMany({
    where: { organizationId },
    orderBy: { checkInDate: 'desc' },
    include: {
      guest: { select: { id: true, name: true } },
      room: { select: { id: true, number: true } },
      roomType: { select: { id: true, name: true } },
    },
  });
}

export function getUpcomingReservations(organizationId: string, take = 5) {
  return prisma.reservation.findMany({
    where: { organizationId, status: { in: [...ACTIVE_STATUSES] } },
    orderBy: { checkInDate: 'asc' },
    take,
    include: { guest: { select: { name: true } } },
  });
}

export function getReservationById(organizationId: string, id: string) {
  return prisma.reservation.findFirst({
    where: { id, organizationId },
    include: {
      guest: true,
      room: true,
      roomType: true,
      invoice: { include: { lineItems: true, payments: { orderBy: { paidAt: 'asc' } } } },
      feedback: true,
    },
  });
}

/** Rooms of the given type with no CONFIRMED/CHECKED_IN reservation overlapping the requested date range. */
export async function getAvailableRooms(
  organizationId: string,
  roomTypeId: string,
  checkInDate: Date,
  checkOutDate: Date,
  excludeReservationId?: string,
) {
  const rooms = await prisma.room.findMany({
    where: { organizationId, roomTypeId, status: { not: 'OUT_OF_ORDER' } },
    orderBy: { number: 'asc' },
  });

  if (rooms.length === 0) return [];

  const conflicts = await prisma.reservation.findMany({
    where: {
      organizationId,
      roomId: { in: rooms.map((r) => r.id) },
      status: { in: [...ACTIVE_STATUSES] },
      checkInDate: { lt: checkOutDate },
      checkOutDate: { gt: checkInDate },
      ...(excludeReservationId ? { id: { not: excludeReservationId } } : {}),
    },
    select: { roomId: true },
  });

  const blockedRoomIds = new Set(conflicts.map((c) => c.roomId));
  return rooms.filter((r) => !blockedRoomIds.has(r.id));
}
