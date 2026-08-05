import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getChartOfAccounts } from '@/features/finance/data/accounts';
import { getAccountLedger } from '@/features/finance/data/ledger';

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{ accountId?: string; from?: string; to?: string }>;
}) {
  const { accountId, from, to } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const accounts = await getChartOfAccounts(organizationId);
  const selectedAccountId = accountId || accounts[0]?.id;

  const ledger = selectedAccountId
    ? await getAccountLedger(organizationId, selectedAccountId, {
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      })
    : null;

  return (
    <div className="grid gap-4">
      <form className="flex flex-wrap items-end gap-3" method="get">
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor="ledger-account">
            Account
          </label>
          <Select name="accountId" defaultValue={selectedAccountId}>
            <SelectTrigger id="ledger-account" className="w-64">
              <SelectValue placeholder="Select account" />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.code} · {account.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ledger-from">From</Label>
          <Input id="ledger-from" name="from" type="date" defaultValue={from} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="ledger-to">To</Label>
          <Input id="ledger-to" name="to" type="date" defaultValue={to} />
        </div>
        <Button type="submit" variant="outline">
          Apply
        </Button>
      </form>

      {!ledger?.account ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No accounts yet. Add one under Chart of Accounts.
        </p>
      ) : (
        <>
          <p className="text-sm">
            Balance:{' '}
            <span className="font-semibold">
              ${(ledger.lines.at(-1)?.runningBalance ?? 0).toFixed(2)}
            </span>
          </p>
          {ledger.lines.length === 0 ? (
            <p className="text-muted-foreground py-12 text-center text-sm">
              No activity for this account in the selected range.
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
                {ledger.lines.map(({ line, runningBalance }) => (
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
        </>
      )}
    </div>
  );
}
