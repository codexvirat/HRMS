import { NextResponse } from 'next/server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { parseOrgSettings } from '@/features/admin/data/org-settings';
import { buildGstEInvoicePayload } from '@/features/pms/data/gst-einvoice';
import { getInvoiceForPdf } from '@/features/pms/data/invoices';
import { fail } from '@/lib/api-response';

/**
 * Session-authenticated (not API-key) download endpoint — same pattern as
 * src/app/api/pms/invoices/[id]/pdf/route.ts. Returns the e-invoice request
 * payload an org would submit to their own GSP; this platform never
 * generates a real IRN/signed QR (see gst-einvoice.ts's header comment).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const organizationId = await requireActiveOrganizationId();
  const { id } = await params;

  const invoice = await getInvoiceForPdf(organizationId, id);
  if (!invoice) {
    return fail('NOT_FOUND', 'Invoice not found', undefined, 404);
  }

  const { gstin: sellerGstin, stateCode: sellerStateCode } = parseOrgSettings(
    invoice.organization.settings,
  );
  const payload = buildGstEInvoicePayload({
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: invoice.createdAt,
    sellerLegalName: invoice.organization.name,
    sellerGstin: sellerGstin ?? null,
    sellerStateCode: sellerStateCode ?? null,
    buyerLegalName: invoice.reservation.guest.name,
    buyerGstin: invoice.reservation.guest.gstin,
    lineItems: invoice.lineItems.map((item) => ({
      description: item.description,
      hsnSac: item.hsnSac,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      amount: Number(item.amount),
      gstRatePercent: Number(item.gstRatePercent),
    })),
    subtotal: Number(invoice.subtotal),
    taxTotal: Number(invoice.taxTotal),
    total: Number(invoice.total),
  });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="gst-einvoice-${invoice.invoiceNumber}.json"`,
    },
  });
}
