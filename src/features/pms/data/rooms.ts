import { prisma } from '@/core/infrastructure/db/prisma';

export function getRoomTypes(organizationId: string) {
  return prisma.roomType.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    include: { _count: { select: { rooms: true } } },
  });
}

// Client components can't receive Prisma's Decimal instances as props
// (only plain serializable objects cross the server/client boundary), so
// this — unlike getRoomTypes — converts baseRate to a plain number.
export async function getRoomTypeOptions(organizationId: string) {
  const roomTypes = await prisma.roomType.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, baseRate: true, capacity: true },
  });
  return roomTypes.map((rt) => ({ ...rt, baseRate: Number(rt.baseRate) }));
}

export function getRooms(organizationId: string, propertyId?: string) {
  return prisma.room.findMany({
    where: { organizationId, ...(propertyId ? { propertyId } : {}) },
    orderBy: [{ floor: 'asc' }, { number: 'asc' }],
    include: { roomType: { select: { name: true } }, property: { select: { name: true } } },
  });
}

export function getRoomOptions(organizationId: string, roomTypeId?: string) {
  return prisma.room.findMany({
    where: { organizationId, ...(roomTypeId ? { roomTypeId } : {}) },
    orderBy: { number: 'asc' },
    select: { id: true, number: true, floor: true, status: true, roomTypeId: true },
  });
}

export function getRoomCounts(organizationId: string) {
  return prisma.room.groupBy({
    by: ['status'],
    where: { organizationId },
    _count: true,
  });
}
