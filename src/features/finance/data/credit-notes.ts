import { prisma } from '@/core/infrastructure/db/prisma';

export function getCreditNotes(organizationId: string) {
  return prisma.creditNote.findMany({
    where: { organizationId },
    include: {
      invoice: { select: { id: true, invoiceNumber: true } },
      posOrder: { select: { id: true, type: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}
