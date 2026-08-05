import { prisma } from '@/core/infrastructure/db/prisma';

export interface PendingInvoice {
  id: string;
  invoiceNumber: string;
  guestName: string;
  total: number;
  paid: number;
  balance: number;
  createdAt: Date;
}

/** Unpaid (or partially paid) PMS invoices — the outstanding receivables view. */
export async function getPendingInvoices(organizationId: string): Promise<PendingInvoice[]> {
  const invoices = await prisma.invoice.findMany({
    where: { organizationId, status: 'UNPAID' },
    include: { reservation: { include: { guest: { select: { name: true } } } }, payments: true },
    orderBy: { createdAt: 'desc' },
  });

  return invoices.map((invoice) => {
    const total = Number(invoice.total);
    const paid = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      guestName: invoice.reservation.guest.name,
      total,
      paid,
      balance: Math.max(0, total - paid),
      createdAt: invoice.createdAt,
    };
  });
}

export async function getOutstandingReceivablesTotal(organizationId: string): Promise<number> {
  const pending = await getPendingInvoices(organizationId);
  return pending.reduce((sum, invoice) => sum + invoice.balance, 0);
}

/** A lightweight invoice picker list for the credit note form. */
export function getInvoicesForCreditNote(organizationId: string) {
  return prisma.invoice.findMany({
    where: { organizationId, status: { not: 'CANCELLED' } },
    select: { id: true, invoiceNumber: true },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
}
