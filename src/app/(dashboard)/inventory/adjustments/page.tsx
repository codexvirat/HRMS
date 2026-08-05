import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { AdjustmentFormDialog } from '@/features/inventory/components/adjustment-form-dialog';
import { getStockAdjustments } from '@/features/inventory/data/adjustments';
import { getInventoryItemOptions } from '@/features/inventory/data/items';
import { getWarehouses } from '@/features/inventory/data/warehouses';

export default async function AdjustmentsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [adjustments, warehouses, items] = await Promise.all([
    getStockAdjustments(organizationId),
    getWarehouses(organizationId),
    getInventoryItemOptions(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{adjustments.length} adjustments</p>
        <AdjustmentFormDialog warehouses={warehouses} items={items} />
      </div>

      {adjustments.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No stock adjustments yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Warehouse</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Lines</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {adjustments.map((adjustment) => (
              <TableRow key={adjustment.id}>
                <TableCell>{adjustment.warehouse.name}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{adjustment.reason}</Badge>
                </TableCell>
                <TableCell>{adjustment.items.length}</TableCell>
                <TableCell>{new Date(adjustment.createdAt).toLocaleDateString()}</TableCell>
                <TableCell className="text-muted-foreground">{adjustment.notes || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
