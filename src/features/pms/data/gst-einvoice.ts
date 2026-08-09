import { computeGstAmount, splitCgstSgst } from './gst-math';

// Builds the request payload an org would submit to their GSP (GST Suvidha
// Provider) to obtain a signed IRN/QR code — this platform has no GSP
// credentials (same honest-gap precedent as Zoho Books, see
// src/features/integrations/data/config-status.ts), so it never fabricates
// an IRN or a signed QR. It also does not populate real-schema fields this
// platform doesn't collect (seller/buyer street address, PIN code — no
// Organization or Guest address field exists) rather than invent them.
// Shaped after the GSTN e-invoice schema's (INV-01) core mandatory
// sections: Version, DocDtls, SellerDtls, BuyerDtls, ItemList, ValDtls.

export interface GstEInvoiceLineItem {
  description: string;
  hsnSac: string | null;
  quantity: number;
  unitPrice: number;
  amount: number;
  gstRatePercent: number;
}

export interface GstEInvoiceInput {
  invoiceNumber: string;
  invoiceDate: Date;
  sellerLegalName: string;
  sellerGstin: string | null;
  sellerStateCode: string | null;
  buyerLegalName: string;
  buyerGstin: string | null;
  lineItems: GstEInvoiceLineItem[];
  subtotal: number;
  taxTotal: number;
  total: number;
}

export interface GstEInvoicePayload {
  Version: string;
  DocDtls: { Typ: 'INV'; No: string; Dt: string };
  SellerDtls: { LglNm: string; Gstin: string | null; Stcd: string | null };
  BuyerDtls: { LglNm: string; Gstin: string | null };
  ItemList: Array<{
    SlNo: number;
    PrdDesc: string;
    HsnCd: string | null;
    Qty: number;
    UnitPrice: number;
    TotAmt: number;
    GstRt: number;
    CgstAmt: number;
    SgstAmt: number;
  }>;
  ValDtls: { AssVal: number; CgstVal: number; SgstVal: number; TotInvVal: number };
}

function formatEInvoiceDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${date.getFullYear()}`;
}

export function buildGstEInvoicePayload(input: GstEInvoiceInput): GstEInvoicePayload {
  const { cgst: totalCgst, sgst: totalSgst } = splitCgstSgst(input.taxTotal);

  const itemList = input.lineItems.map((item, index) => {
    const lineTax = computeGstAmount(item.amount, item.gstRatePercent);
    const { cgst, sgst } = splitCgstSgst(lineTax);
    return {
      SlNo: index + 1,
      PrdDesc: item.description,
      HsnCd: item.hsnSac,
      Qty: item.quantity,
      UnitPrice: item.unitPrice,
      TotAmt: item.amount,
      GstRt: item.gstRatePercent,
      CgstAmt: cgst,
      SgstAmt: sgst,
    };
  });

  return {
    Version: 'INV-01-subset', // not a real GSP-accepted version string — see file header
    DocDtls: { Typ: 'INV', No: input.invoiceNumber, Dt: formatEInvoiceDate(input.invoiceDate) },
    SellerDtls: {
      LglNm: input.sellerLegalName,
      Gstin: input.sellerGstin,
      Stcd: input.sellerStateCode,
    },
    BuyerDtls: { LglNm: input.buyerLegalName, Gstin: input.buyerGstin },
    ItemList: itemList,
    ValDtls: {
      AssVal: input.subtotal,
      CgstVal: totalCgst,
      SgstVal: totalSgst,
      TotInvVal: input.total,
    },
  };
}
