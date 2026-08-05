import { prisma } from '@/core/infrastructure/db/prisma';

export function getCoupons(organizationId: string) {
  return prisma.coupon.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
  });
}

export function getCouponRedemptions(organizationId: string) {
  return prisma.couponRedemption.findMany({
    where: { organizationId },
    orderBy: { redeemedAt: 'desc' },
    include: {
      coupon: { select: { code: true } },
      customer: { select: { name: true, phone: true } },
    },
  });
}
