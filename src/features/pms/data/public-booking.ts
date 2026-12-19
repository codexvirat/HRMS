import { prisma } from '@/core/infrastructure/db/prisma';

import { getRoomTypesAvailability } from './availability';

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
 * Room types bookable for the whole range — a type is listed when it has a
 * free unit every night, counted per type (unassigned OTA reservations
 * included) via getRoomTypesAvailability. `availableCount` is the tightest
 * night's free count.
 */
export async function getAvailableRoomTypesForRange(
  organizationId: string,
  checkInDate: Date,
  checkOutDate: Date,
): Promise<BookableRoomType[]> {
  const roomTypes = await prisma.roomType.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
  });
  const availability = await getRoomTypesAvailability(
    prisma,
    organizationId,
    roomTypes.map((rt) => rt.id),
    checkInDate,
    checkOutDate,
  );

  return roomTypes
    .map((rt) => {
      const nights = availability.get(rt.id) ?? [];
      return {
        id: rt.id,
        name: rt.name,
        description: rt.description,
        baseRate: Number(rt.baseRate),
        capacity: rt.capacity,
        amenities: rt.amenities,
        availableCount: nights.length > 0 ? Math.min(...nights.map((n) => n.available)) : 0,
      };
    })
    .filter((rt) => rt.availableCount > 0);
}
