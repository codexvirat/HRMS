import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteChartOfAccount } from '@/features/finance/actions/account.action';
import { AccountFormDialog } from '@/features/finance/components/account-form-dialog';
import { getChartOfAccounts } from '@/features/finance/data/accounts';

export default async function ChartOfAccountsPage() {
  const organizationId = await requireActiveOrganizationId();
  const accounts = await getChartOfAccounts(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{accounts.length} accounts</p>
        <AccountFormDialog />
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Source</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {accounts.map((account) => (
            <TableRow key={account.id}>
              <TableCell className="font-mono text-xs">{account.code}</TableCell>
              <TableCell>{account.name}</TableCell>
              <TableCell>
                <Badge variant="secondary">{account.type}</Badge>
              </TableCell>
              <TableCell>
                {account.isSystem ? (
                  <span className="text-muted-foreground text-xs">System</span>
                ) : (
                  <span className="text-muted-foreground text-xs">Custom</span>
                )}
              </TableCell>
              <TableCell>
                {!account.isSystem && (
                  <div className="flex justify-end gap-1">
                    <AccountFormDialog account={account} />
                    <DeleteButton
                      action={deleteChartOfAccount.bind(null, account.id)}
                      confirmMessage={`Delete account "${account.name}"?`}
                    />
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
