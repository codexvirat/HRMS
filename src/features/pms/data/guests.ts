import { prisma } from '@/core/infrastructure/db/prisma';

export function getGuests(organizationId: string) {
  return prisma.guest.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { reservations: true } } },
  });
}

export function getGuestOptions(organizationId: string) {
  return prisma.guest.findMany({
    where: { organizationId, blacklisted: false },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, email: true },
  });
}

export function getGuestById(organizationId: string, guestId: string) {
  return prisma.guest.findFirst({
    where: { id: guestId, organizationId },
    include: {
      reservations: {
        orderBy: { checkInDate: 'desc' },
        include: { roomType: { select: { name: true } }, room: { select: { number: true } } },
      },
      feedback: { orderBy: { createdAt: 'desc' } },
    },
  });
}
