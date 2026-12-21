/**
 * Kitchen order tickets (KOT) from the billing screen — pure, browser-safe.
 *
 * Each cart line is routed to a station (item override → category →
 * fallback "Kitchen"). For a running (held) order only the change since the
 * last KOT is printed: new quantities as normal lines, reduced quantities
 * as CANCEL lines, so the kitchen never cooks the same item twice.
 */
import type { BillSyncInput } from '../schemas/bill.schema';
import { computeBill } from './bill-math';
import type { CartLine } from './billing-cart';
import { EscPosWriter } from './escpos-writer';

export interface KotPrinter {
  name: string;
  ipAddress: string;
  port: number;
}

export interface KotStation {
  id: string;
  name: string;
  printer: KotPrinter | null;
}

export interface KotLine {
  name: string;
  variantName: string | null;
  addons: string[];
  /** Negative = cancelled after an earlier KOT. */
  quantity: number;
}

export interface Kot {
  station: KotStation;
  lines: KotLine[];
}

export const FALLBACK_STATION: KotStation = { id: 'unrouted', name: 'Kitchen', printer: null };

/** What has already gone to the kitchen for each cart line (keyed by CartLine.key). */
export interface SentLine {
  quantity: number;
  menuItemId: string;
  name: string;
  variantName: string | null;
  addons: string[];
}
export type SentMap = Record<string, SentLine>;

export function buildKots(
  cart: CartLine[],
  sent: SentMap,
  resolveStation: (menuItemId: string) => KotStation | null,
): Kot[] {
  const byStation = new Map<string, Kot>();
  const push = (menuItemId: string, line: KotLine) => {
    const station = resolveStation(menuItemId) ?? FALLBACK_STATION;
    const kot = byStation.get(station.id) ?? { station, lines: [] };
    kot.lines.push(line);
    byStation.set(station.id, kot);
  };

  for (const line of cart) {
    const delta = line.quantity - (sent[line.key]?.quantity ?? 0);
    if (delta === 0) continue;
    push(line.menuItemId, {
      name: line.name,
      variantName: line.variantName,
      addons: line.addons.map((a) => a.name),
      quantity: delta,
    });
  }
  // Sent earlier and since removed from the cart → cancellation.
  for (const [key, was] of Object.entries(sent)) {
    if (was.quantity <= 0 || cart.some((l) => l.key === key)) continue;
    push(was.menuItemId, {
      name: was.name,
      variantName: was.variantName,
      addons: was.addons,
      quantity: -was.quantity,
    });
  }
  return [...byStation.values()].sort((a, b) => a.station.name.localeCompare(b.station.name));
}

/** After printing: everything currently in the cart counts as sent. */
export function markAllSent(cart: CartLine[]): SentMap {
  return Object.fromEntries(
    cart.map((l) => [
      l.key,
      {
        quantity: l.quantity,
        menuItemId: l.menuItemId,
        name: l.name,
        variantName: l.variantName,
        addons: l.addons.map((a) => a.name),
      },
    ]),
  );
}

export interface KotHeader {
  kotNumber: number;
  orderType: string;
  tableLabel?: string | null;
  counter: string;
  at: Date;
  timeZone: string;
  billNumber?: string | null;
}

const TYPE_LABEL: Record<string, string> = {
  DINE_IN: 'DINE-IN',
  TAKEAWAY: 'TAKEAWAY',
  DELIVERY: 'DELIVERY',
};

function shortTime(at: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-IN', { timeZone, hour: '2-digit', minute: '2-digit' }).format(
    at,
  );
}

/** ESC/POS bytes for one station's KOT. No prices. */
export function buildKotBytes(kot: Kot, header: KotHeader): Uint8Array {
  const w = new EscPosWriter(32);
  w.align('center').bold(`KOT #${header.kotNumber} - ${kot.station.name.toUpperCase()}`);
  w.line(
    `${TYPE_LABEL[header.orderType] ?? header.orderType}${header.tableLabel ? `  TABLE ${header.tableLabel}` : ''}`,
  );
  w.align('left');
  w.pair(header.counter, shortTime(header.at, header.timeZone));
  if (header.billNumber) w.line(`Bill ${header.billNumber}`);
  w.divider();
  for (const line of kot.lines) {
    const name = `${line.name}${line.variantName ? ` (${line.variantName})` : ''}`;
    if (line.quantity < 0) {
      w.bold(`CANCEL ${-line.quantity} x ${name}`);
    } else {
      w.large(`${line.quantity} x ${name}`);
    }
    if (line.addons.length > 0) w.line(`   + ${line.addons.join(', ')}`);
  }
  w.divider();
  w.feed(3).cut();
  return w.toBytes();
}

/** ESC/POS bytes for the customer bill (same numbers as the on-screen/printed bill). */
export function buildBillReceiptBytes(
  bill: BillSyncInput,
  organization: { name: string; gstin: string | null; timeZone: string },
  cancelReason?: string | null,
  preBill = false,
): Uint8Array {
  const totals = computeBill(bill.lines, bill.discount ?? null);
  const money = (v: number) => v.toFixed(2);
  const w = new EscPosWriter(32);
  w.align('center').bold(organization.name);
  if (organization.gstin) w.line(`GSTIN: ${organization.gstin}`);
  w.line(preBill ? 'BILL - NOT PAID' : 'TAX INVOICE');
  if (cancelReason) w.bold('*** CANCELLED ***').line(cancelReason);
  w.align('left');
  w.pair(preBill ? 'Pre-bill' : `Bill ${bill.billNumber}`, TYPE_LABEL[bill.type] ?? bill.type);
  w.line(
    new Intl.DateTimeFormat('en-IN', {
      timeZone: organization.timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(bill.billedAt)) + (bill.tableLabel ? `  Table ${bill.tableLabel}` : ''),
  );
  w.divider();
  bill.lines.forEach((line, i) => {
    const name = `${line.quantity} x ${line.name}${line.variantName ? ` (${line.variantName})` : ''}`;
    w.pair(name.slice(0, 22), money(totals.lines[i].lineTotal));
    if (line.addons.length > 0) w.line(`   + ${line.addons.map((a) => a.name).join(', ')}`);
  });
  w.divider();
  w.pair('Subtotal', money(totals.subtotal));
  if (totals.discountAmount > 0) w.pair('Discount', `-${money(totals.discountAmount)}`);
  for (const row of totals.taxBreakup) {
    w.pair(`CGST ${row.gstRatePercent / 2}%`, money(row.cgst));
    w.pair(`SGST ${row.gstRatePercent / 2}%`, money(row.sgst));
  }
  if (totals.roundOff !== 0) w.pair('Round off', money(totals.roundOff));
  w.bold(`TOTAL  Rs.${money(totals.total)}`);
  if (!preBill) {
    w.line(`Paid: ${bill.payments.map((p) => `${p.method} ${money(p.amount)}`).join(', ')}`);
  }
  w.align('center').feed(1).line('Thank you! Visit again.');
  w.feed(3).cut();
  return w.toBytes();
}
