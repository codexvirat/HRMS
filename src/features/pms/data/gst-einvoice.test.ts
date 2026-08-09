import { describe, expect, it } from 'vitest';

import { buildGstEInvoicePayload, type GstEInvoiceInput } from './gst-einvoice';

const fixture: GstEInvoiceInput = {
  invoiceNumber: 'INV-0001',
  invoiceDate: new Date(2026, 0, 15),
  sellerLegalName: 'Test Hotel Pvt Ltd',
  sellerGstin: '27AAAAA0000A1Z5',
  sellerStateCode: '27',
  buyerLegalName: 'Jane Doe',
  buyerGstin: null,
  lineItems: [
    {
      description: 'Room charge (x2 nights)',
      hsnSac: '996311',
      quantity: 2,
      unitPrice: 100,
      amount: 200,
      gstRatePercent: 12,
    },
  ],
  subtotal: 200,
  taxTotal: 24,
  total: 224,
};

describe('buildGstEInvoicePayload', () => {
  const payload = buildGstEInvoicePayload(fixture);

  it('sets the document number and DD/MM/YYYY date', () => {
    expect(payload.DocDtls.No).toBe('INV-0001');
    expect(payload.DocDtls.Dt).toBe('15/01/2026');
    expect(payload.DocDtls.Typ).toBe('INV');
  });

  it('carries seller GSTIN and state code through', () => {
    expect(payload.SellerDtls.Gstin).toBe('27AAAAA0000A1Z5');
    expect(payload.SellerDtls.Stcd).toBe('27');
  });

  it('leaves buyer GSTIN null when the guest has none', () => {
    expect(payload.BuyerDtls.Gstin).toBeNull();
  });

  it('emits one ItemList entry per line item with HSN and split CGST/SGST', () => {
    expect(payload.ItemList).toHaveLength(1);
    const [item] = payload.ItemList;
    expect(item.HsnCd).toBe('996311');
    expect(item.GstRt).toBe(12);
    expect(item.CgstAmt).toBeCloseTo(12, 5);
    expect(item.SgstAmt).toBeCloseTo(12, 5);
  });

  it('totals in ValDtls match the invoice totals', () => {
    expect(payload.ValDtls.AssVal).toBe(200);
    expect(payload.ValDtls.CgstVal).toBeCloseTo(12, 5);
    expect(payload.ValDtls.SgstVal).toBeCloseTo(12, 5);
    expect(payload.ValDtls.TotInvVal).toBe(224);
  });

  it('produces a valid, non-empty JSON document for zero-tax invoices', () => {
    const zeroTax = buildGstEInvoicePayload({
      ...fixture,
      lineItems: [{ ...fixture.lineItems[0], gstRatePercent: 0 }],
      taxTotal: 0,
      total: 200,
    });
    expect(zeroTax.ItemList[0].CgstAmt).toBe(0);
    expect(zeroTax.ItemList[0].SgstAmt).toBe(0);
    expect(() => JSON.stringify(zeroTax)).not.toThrow();
  });
});
