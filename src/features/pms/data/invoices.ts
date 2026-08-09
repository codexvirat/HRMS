import { prisma } from '@/core/infrastructure/db/prisma';

export function getInvoiceForPdf(organizationId: string, invoiceId: string) {
  return prisma.invoice.findFirst({
    where: { id: invoiceId, organizationId },
    include: {
      lineItems: true,
      payments: { orderBy: { paidAt: 'asc' } },
      reservation: { include: { guest: true, room: true, roomType: true } },
      organization: true,
    },
  });
}
