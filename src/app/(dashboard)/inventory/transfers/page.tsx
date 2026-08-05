import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { TransferFormDialog } from '@/features/inventory/components/transfer-form-dialog';
import { getInventoryItemOptions } from '@/features/inventory/data/items';
import { getStockTransfers } from '@/features/inventory/data/transfers';
import { getWarehouses } from '@/features/inventory/data/warehouses';

export default async function TransfersPage() {
  const organizationId = await requireActiveOrganizationId();
  const [transfers, warehouses, items] = await Promise.all([
    getStockTransfers(organizationId),
    getWarehouses(organizationId),
    getInventoryItemOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{transfers.length} transfers</p>
        <TransferFormDialog warehouses={warehouses} items={items} />
      </div>

      {transfers.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No stock transfers yet. You need at least two warehouses to transfer stock.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Lines</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transfers.map((transfer) => (
              <TableRow key={transfer.id}>
                <TableCell>{transfer.fromWarehouse.name}</TableCell>
                <TableCell>{transfer.toWarehouse.name}</TableCell>
                <TableCell>{transfer.items.length}</TableCell>
                <TableCell>{new Date(transfer.createdAt).toLocaleDateString()}</TableCell>
                <TableCell className="text-muted-foreground">{transfer.notes || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
