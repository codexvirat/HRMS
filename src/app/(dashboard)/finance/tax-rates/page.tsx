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
import { deleteTaxRate } from '@/features/finance/actions/tax-rate.action';
import { TaxRateFormDialog } from '@/features/finance/components/tax-rate-form-dialog';
import { getTaxRates } from '@/features/finance/data/tax-rates';

export default async function TaxRatesPage() {
  const organizationId = await requireActiveOrganizationId();
  const taxRates = await getTaxRates(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{taxRates.length} tax rates</p>
        <TaxRateFormDialog />
      </div>

      {taxRates.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No tax rates yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Rate</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {taxRates.map((taxRate) => (
              <TableRow key={taxRate.id}>
                <TableCell>{taxRate.name}</TableCell>
                <TableCell>{Number(taxRate.ratePercent)}%</TableCell>
                <TableCell>
                  <DeleteButton
                    action={deleteTaxRate.bind(null, taxRate.id)}
                    confirmMessage={`Delete tax rate "${taxRate.name}"?`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
