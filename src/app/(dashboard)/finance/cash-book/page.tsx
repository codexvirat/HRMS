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
import { getCashBook } from '@/features/finance/data/ledger';

export default async function CashBookPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const cashBook = await getCashBook(organizationId, {
    from: from ? new Date(from) : undefined,
    to: to ? new Date(to) : undefined,
  });

  return (
    <div className="grid gap-4">
      <DateRangeFilter from={from} to={to} />

      <p className="text-sm">
        Balance:{' '}
        <span className="font-semibold">
          ${(cashBook.lines.at(-1)?.runningBalance ?? 0).toFixed(2)}
        </span>
      </p>

      {cashBook.lines.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No cash activity in the selected range.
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
            {cashBook.lines.map(({ line, runningBalance }) => (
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
