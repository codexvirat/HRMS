import { prisma } from '@/core/infrastructure/db/prisma';

import { isWithinUpcomingWindow } from './date-match';

export function getCustomers(
  organizationId: string,
  filters: { search?: string; tierId?: string } = {},
) {
  const search = filters.search?.trim();

  return prisma.customer.findMany({
    where: {
      organizationId,
      ...(filters.tierId ? { membershipTierId: filters.tierId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: { membershipTier: { select: { id: true, name: true } } },
  });
}

export function getCustomerById(organizationId: string, customerId: string) {
  return prisma.customer.findFirst({
    where: { id: customerId, organizationId },
    include: {
      membershipTier: true,
      couponRedemptions: {
        orderBy: { redeemedAt: 'desc' },
        include: { coupon: { select: { code: true } } },
      },
      loyaltyRedemptions: {
        orderBy: { redeemedAt: 'desc' },
      },
      notificationLogs: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { campaign: { select: { name: true } } },
      },
    },
  });
}

export function getCustomerByPhone(organizationId: string, phone: string) {
  return prisma.customer.findFirst({
    where: { organizationId, phone },
    select: { id: true, loyaltyPoints: true },
  });
}

export function getCustomerOptions(organizationId: string) {
  return prisma.customer.findMany({
    where: { organizationId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, phone: true },
  });
}

export interface UpcomingDateMatch {
  id: string;
  name: string | null;
  phone: string;
  date: Date;
}

/** Customers whose birthday falls within the next `daysAhead` days. */
export async function getUpcomingBirthdays(
  organizationId: string,
  daysAhead: number,
  from: Date = new Date(),
): Promise<UpcomingDateMatch[]> {
  const customers = await prisma.customer.findMany({
    where: { organizationId, dateOfBirth: { not: null } },
    select: { id: true, name: true, phone: true, dateOfBirth: true },
  });
  return customers
    .filter(
      (c): c is typeof c & { dateOfBirth: Date } =>
        c.dateOfBirth !== null && isWithinUpcomingWindow(c.dateOfBirth, from, daysAhead),
    )
    .map((c) => ({ id: c.id, name: c.name, phone: c.phone, date: c.dateOfBirth }));
}

/** Customers whose anniversary falls within the next `daysAhead` days. */
export async function getUpcomingAnniversaries(
  organizationId: string,
  daysAhead: number,
  from: Date = new Date(),
): Promise<UpcomingDateMatch[]> {
  const customers = await prisma.customer.findMany({
    where: { organizationId, anniversaryDate: { not: null } },
    select: { id: true, name: true, phone: true, anniversaryDate: true },
  });
  return customers
    .filter(
      (c): c is typeof c & { anniversaryDate: Date } =>
        c.anniversaryDate !== null && isWithinUpcomingWindow(c.anniversaryDate, from, daysAhead),
    )
    .map((c) => ({ id: c.id, name: c.name, phone: c.phone, date: c.anniversaryDate }));
}
