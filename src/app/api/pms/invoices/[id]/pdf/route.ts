import { NextResponse } from 'next/server';

import { parseOrgSettings } from '@/features/admin/data/org-settings';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getInvoiceForPdf } from '@/features/pms/data/invoices';
import { renderInvoicePdf } from '@/features/pms/data/invoice-pdf';
import { fail } from '@/lib/api-response';

/**
 * Session-authenticated (not API-key) download endpoint — same-origin "click
 * a button in the dashboard" export, same pattern as
 * src/app/api/integrations/tally-export/route.ts.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const organizationId = await requireActiveOrganizationId();
  const { id } = await params;

  const invoice = await getInvoiceForPdf(organizationId, id);
  if (!invoice) {
    return fail('NOT_FOUND', 'Invoice not found', undefined, 404);
  }

  const { currency, gstin: organizationGstin } = parseOrgSettings(invoice.organization.settings);
  const buffer = await renderInvoicePdf({
    organizationName: invoice.organization.name,
    organizationGstin: organizationGstin ?? null,
    currency: currency ?? 'USD',
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    createdAt: invoice.createdAt,
    guestName: invoice.reservation.guest.name,
    guestEmail: invoice.reservation.guest.email,
    guestPhone: invoice.reservation.guest.phone,
    guestGstin: invoice.reservation.guest.gstin,
    roomTypeName: invoice.reservation.roomType.name,
    roomNumber: invoice.reservation.room?.number ?? null,
    checkInDate: invoice.reservation.checkInDate,
    checkOutDate: invoice.reservation.checkOutDate,
    lineItems: invoice.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      amount: Number(item.amount),
      hsnSac: item.hsnSac,
      gstRatePercent: Number(item.gstRatePercent),
    })),
    subtotal: Number(invoice.subtotal),
    taxTotal: Number(invoice.taxTotal),
    total: Number(invoice.total),
    payments: invoice.payments.map((payment) => ({
      method: payment.method,
      amount: Number(payment.amount),
      paidAt: payment.paidAt,
    })),
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`,
    },
  });
}
