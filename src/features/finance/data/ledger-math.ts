// Pure running-balance math for account ledgers, free of Prisma/env imports
// so it can be unit tested directly (same rationale as journal-math.ts).

export interface LedgerLineInput {
  debit: number;
  credit: number;
}

export interface LedgerLineWithBalance<T extends LedgerLineInput> {
  line: T;
  runningBalance: number;
}

// ASSET/EXPENSE accounts increase with a debit; LIABILITY/EQUITY/INCOME
// accounts increase with a credit — standard trial-balance convention. This
// determines the sign each line contributes to the running balance.
const DEBIT_NORMAL_TYPES = new Set(['ASSET', 'EXPENSE']);

export function isDebitNormal(accountType: string): boolean {
  return DEBIT_NORMAL_TYPES.has(accountType);
}

/**
 * Walks an ordered list of journal lines (oldest first) for a single
 * account, accumulating a running balance in the account's natural
 * direction (debit-normal for ASSET/EXPENSE, credit-normal otherwise).
 */
export function computeRunningBalance<T extends LedgerLineInput>(
  lines: T[],
  accountType: string,
  openingBalance = 0,
): LedgerLineWithBalance<T>[] {
  const debitNormal = isDebitNormal(accountType);
  let balance = openingBalance;
  return lines.map((line) => {
    const delta = debitNormal ? line.debit - line.credit : line.credit - line.debit;
    balance += delta;
    return { line, runningBalance: balance };
  });
}
