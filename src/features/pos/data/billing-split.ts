/**
 * Pure split-bill / split-payment / shift-summary math for the billing
 * screen and the day-end report. No prisma / browser APIs.
 */
import type { CartLine } from './billing-cart';
import { round2, type BillDiscount } from './bill-math';

export type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'OTHER';
export const PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'UPI', 'CARD', 'OTHER'];

export interface PaymentRow {
  method: PaymentMethod;
  amount: number;
}

// ---------------------------------------------------------------------------
// Split payment (one bill, several methods)
// ---------------------------------------------------------------------------

/** Merges rows of the same method and drops zero rows. */
export function normalizePayments(rows: PaymentRow[]): PaymentRow[] {
  const byMethod = new Map<PaymentMethod, number>();
  for (const row of rows) {
    if (!(row.amount > 0)) continue;
    byMethod.set(row.method, round2((byMethod.get(row.method) ?? 0) + row.amount));
  }
  return [...byMethod.entries()].map(([method, amount]) => ({ method, amount }));
}

/** Error message, or null when the rows exactly cover the total. */
export function validatePayments(rows: PaymentRow[], total: number): string | null {
  if (rows.some((r) => !Number.isFinite(r.amount) || r.amount < 0)) {
    return 'Payment amounts must be positive.';
  }
  const paid = round2(rows.reduce((s, r) => s + (r.amount > 0 ? r.amount : 0), 0));
  if (paid === 0) return 'Enter at least one payment.';
  const diff = round2(total - paid);
  if (diff > 0.01) return `₹${diff.toFixed(2)} still to be paid.`;
  if (diff < -0.01) return `Payments exceed the total by ₹${(-diff).toFixed(2)}.`;
  return null;
}

/** Remaining amount, for pre-filling the next payment row. */
export function remainingToPay(rows: PaymentRow[], total: number): number {
  return Math.max(0, round2(total - rows.reduce((s, r) => s + (r.amount > 0 ? r.amount : 0), 0)));
}

// ---------------------------------------------------------------------------
// Split bill by items (one order → several bills)
// ---------------------------------------------------------------------------

/**
 * `allocation[lineIndex][billIndex]` = how many units of that cart line go
 * on that bill. Every unit must be assigned and every bill must get at
 * least one item.
 */
export function validateSplit(cart: CartLine[], allocation: number[][]): string | null {
  const billCount = allocation[0]?.length ?? 0;
  if (billCount < 2) return 'Split into at least 2 bills.';
  for (const [i, line] of cart.entries()) {
    const row = allocation[i] ?? [];
    if (row.some((q) => !Number.isInteger(q) || q < 0)) return 'Quantities must be whole numbers.';
    const assigned = row.reduce((s, q) => s + q, 0);
    if (assigned !== line.quantity) {
      return `${line.name}: ${assigned} of ${line.quantity} assigned.`;
    }
  }
  for (let b = 0; b < billCount; b++) {
    if (!cart.some((_, i) => (allocation[i]?.[b] ?? 0) > 0)) return `Bill ${b + 1} has no items.`;
  }
  return null;
}

export function splitCart(cart: CartLine[], allocation: number[][]): CartLine[][] {
  const billCount = allocation[0]?.length ?? 0;
  return Array.from({ length: billCount }, (_, b) =>
    cart
      .map((line, i) => ({ ...line, quantity: allocation[i]?.[b] ?? 0 }))
      .filter((line) => line.quantity > 0),
  );
}

/** Default allocation: everything on bill 1. */
export function initialAllocation(cart: CartLine[], billCount: number): number[][] {
  return cart.map((line) =>
    Array.from({ length: billCount }, (_, b) => (b === 0 ? line.quantity : 0)),
  );
}

/**
 * The order's discount, per split bill: a % discount applies to each bill
 * as is; a ₹ discount is shared in proportion to each bill's subtotal (the
 * last bill absorbs paise drift so the parts add up exactly).
 */
export function splitDiscount(
  discount: BillDiscount | null,
  subtotals: number[],
): (BillDiscount | null)[] {
  if (!discount || !(discount.value > 0)) return subtotals.map(() => null);
  if (discount.type === 'PERCENT') return subtotals.map(() => ({ ...discount }));
  const total = subtotals.reduce((s, v) => s + v, 0);
  const capped = Math.min(discount.value, total);
  let given = 0;
  return subtotals.map((sub, i) => {
    const value =
      i === subtotals.length - 1 ? round2(capped - given) : round2((capped * sub) / (total || 1));
    given = round2(given + value);
    return value > 0 ? { type: 'AMOUNT' as const, value } : null;
  });
}

// ---------------------------------------------------------------------------
// Shift / day-end summary
// ---------------------------------------------------------------------------

export interface ShiftBill {
  billNumber: string;
  billedAt: string;
  total: number;
  taxAmount: number;
  discountAmount: number;
  payments: PaymentRow[];
  cancelled: boolean;
}

export interface ShiftSummary {
  billCount: number;
  cancelledCount: number;
  grossSales: number;
  discountTotal: number;
  taxTotal: number;
  netSales: number;
  paymentsByMethod: Record<string, number>;
  cashSales: number;
  openingCash: number;
  expectedCash: number;
  countedCash: number | null;
  variance: number | null;
  firstBillNumber: string | null;
  lastBillNumber: string | null;
}

/**
 * Totals over the bills of a shift. Cancelled bills are counted but add
 * nothing to sales or to the cash expected in the drawer. Expected cash =
 * opening float + cash received; variance = counted − expected.
 */
export function summarizeShift(
  bills: ShiftBill[],
  openingCash: number,
  countedCash: number | null,
): ShiftSummary {
  const active = bills.filter((b) => !b.cancelled);
  const paymentsByMethod: Record<string, number> = {};
  for (const bill of active) {
    for (const p of bill.payments) {
      paymentsByMethod[p.method] = round2((paymentsByMethod[p.method] ?? 0) + p.amount);
    }
  }
  const sum = (pick: (b: ShiftBill) => number) => round2(active.reduce((s, b) => s + pick(b), 0));
  const grossSales = sum((b) => b.total);
  const taxTotal = sum((b) => b.taxAmount);
  const cashSales = paymentsByMethod.CASH ?? 0;
  const expectedCash = round2(openingCash + cashSales);
  const numbers = bills.map((b) => b.billNumber).sort();
  return {
    billCount: active.length,
    cancelledCount: bills.length - active.length,
    grossSales,
    discountTotal: sum((b) => b.discountAmount),
    taxTotal,
    netSales: round2(grossSales - taxTotal),
    paymentsByMethod,
    cashSales,
    openingCash: round2(openingCash),
    expectedCash,
    countedCash: countedCash == null ? null : round2(countedCash),
    variance: countedCash == null ? null : round2(countedCash - expectedCash),
    firstBillNumber: numbers[0] ?? null,
    lastBillNumber: numbers[numbers.length - 1] ?? null,
  };
}
