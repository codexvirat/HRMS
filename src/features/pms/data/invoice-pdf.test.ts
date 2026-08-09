import { describe, expect, it } from 'vitest';

import { renderInvoicePdf, type InvoicePdfData } from './invoice-pdf';

const fixture: InvoicePdfData = {
  organizationName: 'Test Hotel Pvt Ltd',
  organizationGstin: '27AAAAA0000A1Z5',
  currency: 'USD',
  invoiceNumber: 'INV-0001',
  status: 'PAID',
  createdAt: new Date(2026, 0, 15),
  guestName: 'Jane Doe',
  guestEmail: 'jane@example.com',
  guestPhone: '+1 555 0100',
  guestGstin: null,
  roomTypeName: 'Deluxe',
  roomNumber: '204',
  checkInDate: new Date(2026, 0, 10),
  checkOutDate: new Date(2026, 0, 12),
  lineItems: [
    {
      description: 'Room charge (x2 nights)',
      quantity: 2,
      unitPrice: 100,
      amount: 200,
      hsnSac: '996311',
      gstRatePercent: 12,
    },
    {
      description: 'Room service',
      quantity: 1,
      unitPrice: 25,
      amount: 25,
      hsnSac: null,
      gstRatePercent: 0,
    },
  ],
  subtotal: 225,
  taxTotal: 22.5,
  total: 247.5,
  payments: [{ method: 'CASH', amount: 247.5, paidAt: new Date(2026, 0, 12) }],
};

describe('renderInvoicePdf', () => {
  it('produces a non-empty buffer starting with the PDF magic bytes', async () => {
    const buffer = await renderInvoicePdf(fixture);
    expect(buffer.length).toBeGreaterThan(0);
    expect(buffer.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });

  it('produces a valid PDF for an invoice with no line items or payments', async () => {
    const buffer = await renderInvoicePdf({ ...fixture, lineItems: [], payments: [] });
    expect(buffer.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  });
});
