import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getBankBalances, getCashBalance } from '@/features/finance/data/ledger';
import { getJournalEntries } from '@/features/finance/data/journal';
import { getPendingInvoices } from '@/features/finance/data/invoices';
import { getProfitAndLoss } from '@/features/finance/data/reports';

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default async function FinanceOverviewPage() {
  const organizationId = await requireActiveOrganizationId();
  const from = startOfMonth(new Date());

  const [pnl, cashBalance, bankBalances, pendingInvoices, recentEntries] = await Promise.all([
    getProfitAndLoss(organizationId, { from }),
    getCashBalance(organizationId),
    getBankBalances(organizationId),
    getPendingInvoices(organizationId),
    getJournalEntries(organizationId, { take: 8 }),
  ]);

  const outstandingTotal = pendingInvoices.reduce((sum, inv) => sum + inv.balance, 0);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Net profit (this month)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${pnl.netProfit.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Income ${pnl.totalIncome.toFixed(2)} · Expense ${pnl.totalExpense.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cash balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${cashBalance.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Bank balance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">
              ${bankBalances.reduce((sum, b) => sum + b.balance, 0).toFixed(2)}
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              {bankBalances.length} account{bankBalances.length === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Outstanding receivables</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${outstandingTotal.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              {pendingInvoices.length} unpaid invoice{pendingInvoices.length === 1 ? '' : 's'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Outstanding invoices</CardTitle>
          </CardHeader>
          <CardContent>
            {pendingInvoices.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing outstanding.</p>
            ) : (
              <ul className="grid gap-3">
                {pendingInvoices.slice(0, 8).map((invoice) => (
                  <li key={invoice.id} className="flex items-center justify-between text-sm">
                    <span>
                      {invoice.invoiceNumber}{' '}
                      <span className="text-muted-foreground text-xs">{invoice.guestName}</span>
                    </span>
                    <Badge variant="destructive">${invoice.balance.toFixed(2)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent journal entries</CardTitle>
          </CardHeader>
          <CardContent>
            {recentEntries.length === 0 ? (
              <p className="text-muted-foreground text-sm">No journal activity yet.</p>
            ) : (
              <ul className="grid gap-3">
                {recentEntries.map((entry) => {
                  const total = entry.lines.reduce((sum, line) => sum + Number(line.debit), 0);
                  return (
                    <li key={entry.id} className="flex items-center justify-between text-sm">
                      <div>
                        <Link href={`/finance/journal/${entry.id}`} className="hover:underline">
                          {entry.description}
                        </Link>
                        <p className="text-muted-foreground text-xs">
                          {entry.sourceType} · {new Date(entry.entryDate).toLocaleDateString()}
                        </p>
                      </div>
                      <span>${total.toFixed(2)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
