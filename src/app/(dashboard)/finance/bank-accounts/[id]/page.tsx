import { notFound } from 'next/navigation';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { DateRangeFilter } from '@/features/finance/components/date-range-filter';
import { getBankAccountById } from '@/features/finance/data/bank-accounts';
import { getBankStatement } from '@/features/finance/data/ledger';

export default async function BankStatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { id } = await params;
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();

  const bankAccount = await getBankAccountById(organizationId, id);
  if (!bankAccount) {
    notFound();
  }

  const statement = await getBankStatement(organizationId, id, {
    from: from ? new Date(from) : undefined,
    to: to ? new Date(to) : undefined,
  });

  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-xl font-semibold">{bankAccount.name}</h2>
        <p className="text-muted-foreground text-sm">
          {bankAccount.bankName} · {bankAccount.accountNumber}
        </p>
      </div>

      <DateRangeFilter from={from} to={to} />

      <p className="text-sm">
        Balance:{' '}
        <span className="font-semibold">
          $
          {(statement.lines.at(-1)?.runningBalance ?? Number(bankAccount.openingBalance)).toFixed(
            2,
          )}
        </span>
      </p>

      {statement.lines.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No activity in the selected range.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Debit</TableHead>
              <TableHead className="text-right">Credit</TableHead>
              <TableHead className="text-right">Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {statement.lines.map(({ line, runningBalance }) => (
              <TableRow key={line.id}>
                <TableCell>{new Date(line.entryDate).toLocaleDateString()}</TableCell>
                <TableCell>{line.description}</TableCell>
                <TableCell className="text-right">
                  {line.debit > 0 ? `$${line.debit.toFixed(2)}` : ''}
                </TableCell>
                <TableCell className="text-right">
                  {line.credit > 0 ? `$${line.credit.toFixed(2)}` : ''}
                </TableCell>
                <TableCell className="text-right font-medium">
                  ${runningBalance.toFixed(2)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
