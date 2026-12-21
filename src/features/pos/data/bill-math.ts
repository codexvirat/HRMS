/**
 * Pure billing math shared by the offline billing screen (browser) and the
 * server that records synced bills — the printed bill and the stored bill
 * are computed by the same code, so they can never disagree.
 *
 * Indian restaurant conventions:
 * - menu prices exclude GST; GST is charged per line at the item's rate;
 * - a bill-level discount is spread over lines in proportion to their value
 *   and reduces each line's taxable amount (GST is charged after discount);
 * - intra-state GST splits into equal CGST + SGST;
 * - the payable total is rounded to the nearest rupee ("round off").
 *
 * No prisma / env / browser imports: unit-tested in bill-math.test.ts.
 */

export interface BillLineInput {
  quantity: number;
  /** Per-unit price including variant and add-ons, before GST. */
  unitPrice: number;
  gstRatePercent: number;
}

export type BillDiscount = { type: 'AMOUNT'; value: number } | { type: 'PERCENT'; value: number };

export interface BillLine {
  lineTotal: number;
  discount: number;
  taxable: number;
  tax: number;
  gstRatePercent: number;
}

export interface TaxBreakupRow {
  gstRatePercent: number;
  taxable: number;
  cgst: number;
  sgst: number;
  tax: number;
}

export interface BillTotals {
  lines: BillLine[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  roundOff: number;
  total: number;
  taxBreakup: TaxBreakupRow[];
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Per-unit price of a line: the variant price (or item price) plus every add-on. */
export function unitPriceFor(basePrice: number, addons: { price: number }[] = []): number {
  return round2(basePrice + addons.reduce((sum, a) => sum + a.price, 0));
}

function discountValue(subtotal: number, discount?: BillDiscount | null): number {
  if (!discount || !(discount.value > 0) || subtotal <= 0) return 0;
  const raw =
    discount.type === 'PERCENT' ? (subtotal * Math.min(discount.value, 100)) / 100 : discount.value;
  return round2(Math.min(raw, subtotal));
}

export function computeBill(
  inputs: BillLineInput[],
  discount?: BillDiscount | null,
  opts: { roundToRupee?: boolean } = {},
): BillTotals {
  const roundToRupee = opts.roundToRupee ?? true;
  const lineTotals = inputs.map((l) => round2(l.quantity * l.unitPrice));
  const subtotal = round2(lineTotals.reduce((s, v) => s + v, 0));
  const discountAmount = discountValue(subtotal, discount);

  // Proportional allocation; the last discounted line absorbs paise drift so
  // the allocations sum exactly to discountAmount.
  let allocated = 0;
  const lastIndex = lineTotals.reduce((last, v, i) => (v > 0 ? i : last), -1);
  const lines: BillLine[] = inputs.map((input, i) => {
    const lineTotal = lineTotals[i];
    let lineDiscount = 0;
    if (discountAmount > 0 && lineTotal > 0) {
      lineDiscount =
        i === lastIndex
          ? round2(discountAmount - allocated)
          : round2((discountAmount * lineTotal) / subtotal);
      allocated = round2(allocated + lineDiscount);
    }
    const taxable = round2(lineTotal - lineDiscount);
    const tax = round2((taxable * input.gstRatePercent) / 100);
    return {
      lineTotal,
      discount: lineDiscount,
      taxable,
      tax,
      gstRatePercent: input.gstRatePercent,
    };
  });

  const byRate = new Map<number, { taxable: number; tax: number }>();
  for (const line of lines) {
    const row = byRate.get(line.gstRatePercent) ?? { taxable: 0, tax: 0 };
    row.taxable = round2(row.taxable + line.taxable);
    row.tax = round2(row.tax + line.tax);
    byRate.set(line.gstRatePercent, row);
  }
  const taxBreakup: TaxBreakupRow[] = [...byRate.entries()]
    .filter(([rate]) => rate > 0)
    .sort(([a], [b]) => a - b)
    .map(([gstRatePercent, row]) => {
      const cgst = round2(row.tax / 2);
      return {
        gstRatePercent,
        taxable: row.taxable,
        tax: row.tax,
        cgst,
        sgst: round2(row.tax - cgst),
      };
    });

  const taxableAmount = round2(lines.reduce((s, l) => s + l.taxable, 0));
  const taxAmount = round2(lines.reduce((s, l) => s + l.tax, 0));
  const cgst = round2(taxBreakup.reduce((s, r) => s + r.cgst, 0));
  const sgst = round2(taxAmount - cgst);
  const exact = round2(taxableAmount + taxAmount);
  const total = roundToRupee ? Math.round(exact) : exact;
  const roundOff = round2(total - exact);

  return {
    lines,
    subtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    cgst,
    sgst,
    roundOff,
    total,
    taxBreakup,
  };
}

// ---------------------------------------------------------------------------
// Bill numbering: one series per device per financial year (April–March).
// ---------------------------------------------------------------------------

/** "26-27" for any date from 1 Apr 2026 to 31 Mar 2027, in the given time zone. */
export function financialYearLabel(date: Date, timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const start = month >= 4 ? year : year - 1;
  const two = (n: number) => String(n % 100).padStart(2, '0');
  return `${two(start)}-${two(start + 1)}`;
}

/** e.g. "C1/26-27/00042" — 14 characters, inside GST's 16-character limit. */
export function formatBillNumber(deviceCode: string, fyLabel: string, sequence: number): string {
  return `${deviceCode}/${fyLabel}/${String(sequence).padStart(5, '0')}`;
}

export function parseBillNumber(
  billNumber: string,
): { deviceCode: string; fyLabel: string; sequence: number } | null {
  const match = /^([A-Z0-9]{1,4})\/(\d{2}-\d{2})\/(\d{1,9})$/.exec(billNumber);
  if (!match) return null;
  return { deviceCode: match[1], fyLabel: match[2], sequence: Number(match[3]) };
}
