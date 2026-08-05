// Pure aggregation math for the P&L and GST reports, free of Prisma/env
// imports so it can be unit tested directly (same rationale as
// journal-math.ts and ledger-math.ts).

export interface PnlJournalLine {
  accountId: string;
  accountType: string;
  debit: number;
  credit: number;
}

export interface PnlAccountAmount {
  accountId: string;
  amount: number;
}

export interface ProfitAndLoss {
  income: PnlAccountAmount[];
  expense: PnlAccountAmount[];
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
}

/**
 * Aggregates journal lines into a Profit & Loss statement: INCOME accounts
 * net credit-minus-debit (their natural, credit-normal balance), EXPENSE
 * accounts net debit-minus-credit (their natural, debit-normal balance).
 * ASSET/LIABILITY/EQUITY lines are ignored — a P&L only reports income
 * statement accounts, not balance-sheet ones.
 */
export function aggregateProfitAndLoss(lines: PnlJournalLine[]): ProfitAndLoss {
  const incomeByAccount = new Map<string, number>();
  const expenseByAccount = new Map<string, number>();

  for (const line of lines) {
    if (line.accountType === 'INCOME') {
      incomeByAccount.set(
        line.accountId,
        (incomeByAccount.get(line.accountId) ?? 0) + (line.credit - line.debit),
      );
    } else if (line.accountType === 'EXPENSE') {
      expenseByAccount.set(
        line.accountId,
        (expenseByAccount.get(line.accountId) ?? 0) + (line.debit - line.credit),
      );
    }
  }

  const income = [...incomeByAccount.entries()].map(([accountId, amount]) => ({
    accountId,
    amount,
  }));
  const expense = [...expenseByAccount.entries()].map(([accountId, amount]) => ({
    accountId,
    amount,
  }));
  const totalIncome = income.reduce((sum, a) => sum + a.amount, 0);
  const totalExpense = expense.reduce((sum, a) => sum + a.amount, 0);

  return { income, expense, totalIncome, totalExpense, netProfit: totalIncome - totalExpense };
}

export interface GstJournalLine {
  accountCode: string;
  debit: number;
  credit: number;
}

export interface GstReport {
  outputTax: number;
  inputTax: number;
  netPayable: number;
}

/**
 * Output tax is the credit-normal balance of the Tax Payable account (tax
 * collected on sales); input tax is the debit-normal balance of the Input
 * Tax Credit account (tax paid on purchases/expenses, reclaimable). Net
 * payable is whatever's left to remit to the tax authority.
 */
export function aggregateGst(
  lines: GstJournalLine[],
  taxPayableCode: string,
  inputTaxCreditCode: string,
): GstReport {
  const outputTax = lines
    .filter((line) => line.accountCode === taxPayableCode)
    .reduce((sum, line) => sum + (line.credit - line.debit), 0);
  const inputTax = lines
    .filter((line) => line.accountCode === inputTaxCreditCode)
    .reduce((sum, line) => sum + (line.debit - line.credit), 0);

  return { outputTax, inputTax, netPayable: outputTax - inputTax };
}
