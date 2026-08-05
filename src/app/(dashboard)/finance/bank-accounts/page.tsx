import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteBankAccount } from '@/features/finance/actions/bank-account.action';
import { BankAccountFormDialog } from '@/features/finance/components/bank-account-form-dialog';
import { getBankAccounts } from '@/features/finance/data/bank-accounts';
import { getBankBalances } from '@/features/finance/data/ledger';

export default async function BankAccountsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [bankAccounts, balances] = await Promise.all([
    getBankAccounts(organizationId),
    getBankBalances(organizationId),
  ]);
  const balanceById = new Map(balances.map((b) => [b.id, b.balance]));

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{bankAccounts.length} bank accounts</p>
        <BankAccountFormDialog />
      </div>

      {bankAccounts.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No bank accounts yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {bankAccounts.map((bankAccount) => (
            <Card key={bankAccount.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle>{bankAccount.name}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                <p className="text-muted-foreground text-sm">
                  {bankAccount.bankName} · {bankAccount.accountNumber}
                </p>
                <p className="text-lg font-semibold">
                  ${(balanceById.get(bankAccount.id) ?? 0).toFixed(2)}
                </p>
                <div className="flex items-center justify-between">
                  <Link
                    href={`/finance/bank-accounts/${bankAccount.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    View statement
                  </Link>
                  <DeleteButton
                    action={deleteBankAccount.bind(null, bankAccount.id)}
                    confirmMessage={`Delete bank account "${bankAccount.name}"?`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
