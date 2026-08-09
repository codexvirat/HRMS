import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { isS3Configured } from '@/core/infrastructure/storage/s3-client';
import { getExpenseAccounts } from '@/features/finance/data/accounts';
import { getBankAccounts } from '@/features/finance/data/bank-accounts';
import { AttachReceiptDialog } from '@/features/finance/components/attach-receipt-dialog';
import { ExpenseFormDialog } from '@/features/finance/components/expense-form-dialog';
import { getExpenses } from '@/features/finance/data/expenses';
import { getTaxRates } from '@/features/finance/data/tax-rates';
import { getSuppliers } from '@/features/inventory/data/suppliers';

export default async function ExpensesPage() {
  const organizationId = await requireActiveOrganizationId();
  const [expenses, categories, suppliers, taxRates, bankAccounts] = await Promise.all([
    getExpenses(organizationId),
    getExpenseAccounts(organizationId),
    getSuppliers(organizationId),
    getTaxRates(organizationId),
    getBankAccounts(organizationId),
  ]);
  const receiptsEnabled = isS3Configured();

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{expenses.length} expenses</p>
        <ExpenseFormDialog
          categories={categories}
          suppliers={suppliers}
          taxRates={taxRates.map((t) => ({ ...t, ratePercent: Number(t.ratePercent) }))}
          bankAccounts={bankAccounts}
          receiptsEnabled={receiptsEnabled}
        />
      </div>

      {expenses.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No expenses recorded yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.map((expense) => (
              <TableRow key={expense.id}>
                <TableCell>{new Date(expense.expenseDate).toLocaleDateString()}</TableCell>
                <TableCell>{expense.description}</TableCell>
                <TableCell>{expense.categoryAccount.name}</TableCell>
                <TableCell>{expense.supplier?.name ?? '—'}</TableCell>
                <TableCell>{expense.method}</TableCell>
                <TableCell className="text-right">
                  ${(Number(expense.amount) + Number(expense.taxAmount)).toFixed(2)}
                </TableCell>
                <TableCell className="text-right">
                  {expense.receiptKey ? (
                    <a
                      href={`/api/finance/expenses/${expense.id}/receipt`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      View
                    </a>
                  ) : receiptsEnabled ? (
                    <AttachReceiptDialog expenseId={expense.id} />
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
