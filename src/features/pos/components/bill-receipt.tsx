'use client';

import { computeBill } from '../data/bill-math';
import type { BillingSnapshot } from '../data/billing-snapshot';
import type { BillSyncInput } from '../schemas/bill.schema';
import type { ShiftSummary } from '../data/billing-split';
import type { Kot, KotHeader } from '../data/kot';

const TYPE_LABEL = { DINE_IN: 'Dine-in', TAKEAWAY: 'Takeaway', DELIVERY: 'Delivery' } as const;

/**
 * 80mm thermal receipt. Rendered off-screen and printed with the browser's
 * print dialog (works offline; pick the receipt printer once and the
 * browser remembers it). Totals are recomputed from the stored payload with
 * the same bill math the server uses.
 */
/**
 * Off-screen container printed via the browser's print dialog (works
 * offline). Each child receipt starts on a new page/cut.
 */
export function PrintArea({ children }: { children: React.ReactNode }) {
  return (
    <div className="bill-receipt" aria-hidden>
      <style>{`
        .bill-receipt { position: fixed; left: -10000px; top: 0; width: 72mm; font: 12px/1.35 ui-monospace, monospace; color: #000; background: #fff; }
        .bill-receipt .row { display: flex; justify-content: space-between; gap: 8px; }
        .bill-receipt .center { text-align: center; }
        .bill-receipt hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
        .bill-receipt .muted { font-size: 11px; }
        .bill-receipt .receipt-page + .receipt-page { break-before: page; }
        @media print {
          @page { size: 80mm auto; margin: 4mm; }
          body * { visibility: hidden !important; }
          .bill-receipt, .bill-receipt * { visibility: visible !important; }
          .bill-receipt { position: absolute; left: 0; top: 0; }
        }
      `}</style>
      {children}
    </div>
  );
}

export function BillReceipt({
  bill,
  organization,
  money,
  cancelReason,
  preBill = false,
}: {
  bill: BillSyncInput;
  /** Set when reprinting a cancelled bill. */
  cancelReason?: string | null;
  /** Pre-bill for the guest to check before paying: no number, not a tax invoice. */
  preBill?: boolean;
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
    <div className="receipt-page">
      <div className="center">
        <strong>{organization.name}</strong>
        {organization.gstin && <div className="muted">GSTIN: {organization.gstin}</div>}
        <div className="muted">{preBill ? 'BILL — NOT PAID' : 'TAX INVOICE'}</div>
        {cancelReason && (
          <div>
            <strong>*** CANCELLED ***</strong>
            <div className="muted">{cancelReason}</div>
          </div>
        )}
      </div>
      <hr />
      <div className="row">
        <span>{preBill ? 'Pre-bill' : `Bill: ${bill.billNumber}`}</span>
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
      {!preBill && (
        <div className="muted">Paid by {bill.payments.map((p) => p.method).join(', ')}</div>
      )}
      <hr />
      <div className="center muted">Thank you! Visit again.</div>
    </div>
  );
}

/** Day-end / shift close slip for the cashier and manager. */
export function ShiftReceipt({
  organization,
  deviceLabel,
  openedAt,
  closedAt,
  summary,
  note,
  money,
}: {
  organization: BillingSnapshot['organization'];
  deviceLabel: string;
  openedAt: string;
  closedAt: string;
  summary: ShiftSummary;
  note?: string | null;
  money: (value: number) => string;
}) {
  const fmt = (iso: string) =>
    new Intl.DateTimeFormat('en-IN', {
      timeZone: organization.timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  const row = (label: string, value: string) => (
    <div className="row">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div className="receipt-page">
      <div className="center">
        <strong>{organization.name}</strong>
        <div className="muted">DAY-END REPORT · {deviceLabel}</div>
      </div>
      <hr />
      <div className="muted">From {fmt(openedAt)}</div>
      <div className="muted">To {fmt(closedAt)}</div>
      {summary.firstBillNumber && (
        <div className="muted">
          Bills {summary.firstBillNumber} – {summary.lastBillNumber}
        </div>
      )}
      <hr />
      {row('Bills', String(summary.billCount))}
      {row('Cancelled', String(summary.cancelledCount))}
      {row('Net sales', money(summary.netSales))}
      {row('GST', money(summary.taxTotal))}
      {row('Discounts', money(summary.discountTotal))}
      {row('Total sales', money(summary.grossSales))}
      <hr />
      {Object.entries(summary.paymentsByMethod).map(([m, v]) => row(m, money(v)))}
      <hr />
      {row('Opening cash', money(summary.openingCash))}
      {row('Expected cash', money(summary.expectedCash))}
      {summary.countedCash != null && row('Counted cash', money(summary.countedCash))}
      {summary.variance != null &&
        row('Variance', `${summary.variance > 0 ? '+' : ''}${money(summary.variance)}`)}
      {note && <div className="muted">Note: {note}</div>}
    </div>
  );
}

/** Browser-printed KOT (fallback when the print bridge/printer isn't available). */
export function KotSlip({ kot, header }: { kot: Kot; header: KotHeader }) {
  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: header.timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(header.at);
  return (
    <div className="receipt-page">
      <div className="center">
        <strong>
          KOT #{header.kotNumber} · {kot.station.name.toUpperCase()}
        </strong>
        <div>
          {header.orderType.replace('_', '-')}
          {header.tableLabel ? ` · TABLE ${header.tableLabel}` : ''}
        </div>
      </div>
      <div className="row muted">
        <span>{header.counter}</span>
        <span>{time}</span>
      </div>
      {header.billNumber && <div className="muted">Bill {header.billNumber}</div>}
      <hr />
      {kot.lines.map((line, i) => (
        <div key={i} style={{ fontSize: '15px', fontWeight: 700 }}>
          {line.quantity < 0 ? `CANCEL ${-line.quantity}` : line.quantity} × {line.name}
          {line.variantName ? ` (${line.variantName})` : ''}
          {line.addons.length > 0 && (
            <div className="muted" style={{ fontWeight: 400 }}>
              &nbsp;&nbsp;+ {line.addons.join(', ')}
            </div>
          )}
        </div>
      ))}
      <hr />
    </div>
  );
}
