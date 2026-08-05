import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { cancelPurchaseOrder } from '@/features/inventory/actions/purchase-order.action';
import { ReceivePoDialog } from '@/features/inventory/components/receive-po-dialog';
import { getPurchaseOrderById } from '@/features/inventory/data/purchase-orders';
import { getWarehouses } from '@/features/inventory/data/warehouses';

export default async function PurchaseOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const [po, warehouses] = await Promise.all([
    getPurchaseOrderById(organizationId, id),
    getWarehouses(organizationId),
  ]);

  if (!po) {
    notFound();
  }

  const canReceive = po.status === 'DRAFT' || po.status === 'ORDERED';

  return (
    <div className="grid max-w-3xl gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">{po.supplier.name}</h2>
          {po.notes && <p className="text-muted-foreground text-sm">{po.notes}</p>}
        </div>
        <Badge variant={po.status === 'RECEIVED' ? 'default' : 'secondary'}>{po.status}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line items</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {po.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium">{item.item.name}</p>
                <p className="text-muted-foreground text-xs">{item.item.sku}</p>
              </div>
              <div className="text-right">
                <p>
                  {Number(item.quantity)} {item.item.unit.symbol} @ $
                  {Number(item.unitCost).toFixed(2)}
                </p>
                <p className="text-muted-foreground text-xs">
                  ${(Number(item.quantity) * Number(item.unitCost)).toFixed(2)}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {canReceive && (
        <div className="flex gap-2">
          <ReceivePoDialog
            poId={po.id}
            warehouses={warehouses}
            poItems={po.items.map((item) => ({
              id: item.id,
              itemName: item.item.name,
              quantity: Number(item.quantity),
              unitCost: Number(item.unitCost),
            }))}
          />
          <DeleteButton
            action={cancelPurchaseOrder.bind(null, po.id)}
            confirmMessage="Cancel this purchase order?"
            label="Cancel PO"
          />
        </div>
      )}
    </div>
  );
}
