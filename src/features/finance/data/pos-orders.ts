import { prisma } from '@/core/infrastructure/db/prisma';

/** A lightweight POS order picker list for the credit note form. */
export function getPosOrdersForCreditNote(organizationId: string) {
  return prisma.posOrder.findMany({
    where: { organizationId, status: 'PAID' },
    select: { id: true, type: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}
