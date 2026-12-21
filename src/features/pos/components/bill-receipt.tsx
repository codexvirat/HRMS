'use client';

import { computeBill } from '../data/bill-math';
import type { BillingSnapshot } from '../data/billing-snapshot';
import type { BillSyncInput } from '../schemas/bill.schema';

const TYPE_LABEL = { DINE_IN: 'Dine-in', TAKEAWAY: 'Takeaway', DELIVERY: 'Delivery' } as const;

/**
 * 80mm thermal receipt. Rendered off-screen and printed with the browser's
 * print dialog (works offline; pick the receipt printer once and the
 * browser remembers it). Totals are recomputed from the stored payload with
 * the same bill math the server uses.
 */
export function BillReceipt({
  bill,
  organization,
  money,
}: {
  bill: BillSyncInput;
  organization: BillingSnapshot['organization'];
  money: (value: number) => string;
}) {
  const totals = computeBill(bill.lines, bill.discount ?? null);
  const when = new Intl.DateTimeFormat('en-IN', {
    timeZone: organization.timeZone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(bill.billedAt));

  return (
    <div id="bill-receipt-print" className="bill-receipt" aria-hidden>
      <style>{`
        .bill-receipt { position: fixed; left: -10000px; top: 0; width: 72mm; font: 12px/1.35 ui-monospace, monospace; color: #000; background: #fff; }
        .bill-receipt .row { display: flex; justify-content: space-between; gap: 8px; }
        .bill-receipt .center { text-align: center; }
        .bill-receipt hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
        .bill-receipt .muted { font-size: 11px; }
        @media print {
          @page { size: 80mm auto; margin: 4mm; }
          body * { visibility: hidden !important; }
          .bill-receipt, .bill-receipt * { visibility: visible !important; }
          .bill-receipt { position: absolute; left: 0; top: 0; }
        }
      `}</style>
      <div className="center">
        <strong>{organization.name}</strong>
        {organization.gstin && <div className="muted">GSTIN: {organization.gstin}</div>}
        <div className="muted">TAX INVOICE</div>
      </div>
      <hr />
      <div className="row">
        <span>Bill: {bill.billNumber}</span>
        <span>{TYPE_LABEL[bill.type]}</span>
      </div>
      <div className="row muted">
        <span>{when}</span>
        {bill.tableLabel && <span>Table {bill.tableLabel}</span>}
      </div>
      {bill.customerName && <div className="muted">Customer: {bill.customerName}</div>}
      <hr />
      {bill.lines.map((line, i) => (
        <div key={i}>
          <div className="row">
            <span>
              {line.quantity} × {line.name}
              {line.variantName ? ` (${line.variantName})` : ''}
            </span>
            <span>{money(totals.lines[i].lineTotal)}</span>
          </div>
          {line.addons.length > 0 && (
            <div className="muted">&nbsp;&nbsp;+ {line.addons.map((a) => a.name).join(', ')}</div>
          )}
        </div>
      ))}
      <hr />
      <div className="row">
        <span>Subtotal</span>
        <span>{money(totals.subtotal)}</span>
      </div>
      {totals.discountAmount > 0 && (
        <div className="row">
          <span>Discount</span>
          <span>-{money(totals.discountAmount)}</span>
        </div>
      )}
      {totals.taxBreakup.map((row) => (
        <div key={row.gstRatePercent}>
          <div className="row muted">
            <span>CGST {row.gstRatePercent / 2}%</span>
            <span>{money(row.cgst)}</span>
          </div>
          <div className="row muted">
            <span>SGST {row.gstRatePercent / 2}%</span>
            <span>{money(row.sgst)}</span>
          </div>
        </div>
      ))}
      {totals.roundOff !== 0 && (
        <div className="row muted">
          <span>Round off</span>
          <span>
            {totals.roundOff > 0 ? '+' : ''}
            {totals.roundOff.toFixed(2)}
          </span>
        </div>
      )}
      <div className="row">
        <strong>TOTAL</strong>
        <strong>{money(totals.total)}</strong>
      </div>
      <div className="muted">Paid by {bill.payments.map((p) => p.method).join(', ')}</div>
      <hr />
      <div className="center muted">Thank you! Visit again.</div>
    </div>
  );
}
