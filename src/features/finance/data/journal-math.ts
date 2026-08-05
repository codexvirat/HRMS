// Pure double-entry math, deliberately free of any Prisma/env import so it
// can be unit-tested without pulling in the database/env-validation chain
// (same rationale as inventory/data/stock-math.ts and pos/data/order-totals.ts).

export interface JournalLineInput {
  accountId: string;
  debit: number;
  credit: number;
}

const EPSILON = 0.01;

export class UnbalancedJournalEntryError extends Error {
  constructor(totalDebit: number, totalCredit: number) {
    super(
      `Journal entry does not balance: debit ${totalDebit.toFixed(2)} !== credit ${totalCredit.toFixed(2)}`,
    );
    this.name = 'UnbalancedJournalEntryError';
  }
}

/**
 * Throws unless the entry has at least two lines and total debits equal
 * total credits (within a cent, to absorb floating-point rounding) — the
 * fundamental double-entry invariant every posting helper must satisfy
 * before postJournalEntry() is allowed to write anything to the database.
 */
export function assertBalanced(lines: JournalLineInput[]): void {
  if (lines.length < 2) {
    throw new Error('A journal entry needs at least two lines.');
  }
  const totalDebit = lines.reduce((sum, line) => sum + line.debit, 0);
  const totalCredit = lines.reduce((sum, line) => sum + line.credit, 0);
  if (Math.abs(totalDebit - totalCredit) > EPSILON) {
    throw new UnbalancedJournalEntryError(totalDebit, totalCredit);
  }
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Splits a payment amount into its revenue and tax portions, proportional
 * to how the parent invoice's total breaks down between subtotal and tax.
 * Used because InvoicePayments can be partial — each partial payment should
 * recognize revenue and tax in the same ratio as the full bill, rather than
 * booking all the tax against the first payment received. The tax share is
 * rounded to the cent and the revenue share absorbs the remainder, so the
 * two always sum back to exactly `amount` (never off by a rounding cent).
 */
export function splitTaxProportional(
  amount: number,
  taxTotal: number,
  grandTotal: number,
): { revenueShare: number; taxShare: number } {
  if (grandTotal <= 0 || taxTotal <= 0) {
    return { revenueShare: round2(amount), taxShare: 0 };
  }
  const taxShare = round2((amount * taxTotal) / grandTotal);
  return { revenueShare: round2(amount - taxShare), taxShare };
}
