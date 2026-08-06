import { prisma } from '@/core/infrastructure/db/prisma';

export function getPaymentLinks(organizationId: string, take = 50) {
  return prisma.paymentLink.findMany({
    where: { organizationId },
    include: { invoice: { select: { invoiceNumber: true } } },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

export function getPaymentLinkById(organizationId: string, id: string) {
  return prisma.paymentLink.findFirst({
    where: { id, organizationId },
    include: { invoice: true },
  });
}
