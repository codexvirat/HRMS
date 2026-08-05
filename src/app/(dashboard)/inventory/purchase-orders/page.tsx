import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getPurchaseOrders } from '@/features/inventory/data/purchase-orders';

const STATUS_VARIANT: Record<string, 'secondary' | 'default' | 'destructive'> = {
  DRAFT: 'secondary',
  ORDERED: 'secondary',
  RECEIVED: 'default',
  CANCELLED: 'destructive',
};

export default async function PurchaseOrdersPage() {
  const organizationId = await requireActiveOrganizationId();
  const purchaseOrders = await getPurchaseOrders(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{purchaseOrders.length} purchase orders</p>
        <Button render={<Link href="/inventory/purchase-orders/new" />}>New purchase order</Button>
      </div>

      {purchaseOrders.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No purchase orders yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier</TableHead>
              <TableHead>Lines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchaseOrders.map((po) => (
              <TableRow key={po.id}>
                <TableCell>{po.supplier.name}</TableCell>
                <TableCell>{po.items.length}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[po.status] ?? 'secondary'}>{po.status}</Badge>
                </TableCell>
                <TableCell>{new Date(po.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Link
                    href={`/inventory/purchase-orders/${po.id}`}
                    className="text-sm font-medium hover:underline"
                  >
                    View
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
