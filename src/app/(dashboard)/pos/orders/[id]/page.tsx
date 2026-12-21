import { notFound } from 'next/navigation';
import { formatMoney } from '@/lib/money';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getCustomerByPhone } from '@/features/crm/data/customers';
import { AddOrderItemForm } from '@/features/pos/components/add-order-item-form';
import { CheckoutPanel } from '@/features/pos/components/checkout-panel';
import { OrderItemStatusBadge } from '@/features/pos/components/order-item-status-badge';
import { RemoveOrderItemButton } from '@/features/pos/components/remove-order-item-button';
import { computeOrderTotals, getOrderById } from '@/features/pos/data/orders';
import { getMenuItemOptions } from '@/features/pos/data/menu';
import { PrintOrderButtons } from '@/features/integrations/components/print-order-buttons';
import { getActivePrinterDevices } from '@/features/integrations/data/printer-devices';

const TYPE_LABELS: Record<string, string> = {
  DINE_IN: 'Dine-in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const [order, menuItems, printers] = await Promise.all([
    getOrderById(organizationId, id),
    getMenuItemOptions(organizationId),
    getActivePrinterDevices(organizationId),
  ]);

  if (!order) {
    notFound();
  }

  const customer = order.customerPhone
    ? await getCustomerByPhone(organizationId, order.customerPhone)
    : null;

  const totals = computeOrderTotals(order);
  const tableNames = order.tables.map((t) => t.table.name).join(', ');
  const receiptPrinters = printers.filter((p) => p.type === 'RECEIPT');
  const kitchenPrinters = printers.filter((p) => p.type === 'KITCHEN');

  return (
    <div className="grid max-w-3xl gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">
            {TYPE_LABELS[order.type]}
            {tableNames ? ` · ${tableNames}` : ''}
            {order.customerName ? ` · ${order.customerName}` : ''}
          </h2>
          {order.deliveryAddress && (
            <p className="text-muted-foreground text-sm">{order.deliveryAddress}</p>
          )}
        </div>
        <Badge variant={order.status === 'OPEN' ? 'secondary' : 'default'}>{order.status}</Badge>
      </div>

      <PrintOrderButtons
        orderId={order.id}
        receiptPrinters={receiptPrinters}
        kitchenPrinters={kitchenPrinters}
      />

      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {order.items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No items yet.</p>
          ) : (
            <ul className="grid gap-3">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">
                      {item.quantity} x {item.menuItem.name}
                    </p>
                    {item.notes && <p className="text-muted-foreground text-xs">{item.notes}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span>{formatMoney(item.quantity * Number(item.unitPrice))}</span>
                    <OrderItemStatusBadge status={item.status} />
                    {order.status === 'OPEN' && (
                      <RemoveOrderItemButton orderId={order.id} orderItemId={item.id} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {order.status === 'OPEN' && <AddOrderItemForm orderId={order.id} menuItems={menuItems} />}
        </CardContent>
      </Card>

      {order.status === 'OPEN' && (
        <Card>
          <CardHeader>
            <CardTitle>Checkout</CardTitle>
          </CardHeader>
          <CardContent>
            <CheckoutPanel
              orderId={order.id}
              totals={totals}
              discountAmount={Number(order.discountAmount)}
              tipAmount={Number(order.tipAmount)}
              taxAmount={Number(order.taxAmount)}
              customerLoyaltyPoints={customer?.loyaltyPoints ?? null}
            />
          </CardContent>
        </Card>
      )}

      {order.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Payments</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {order.payments.map((payment) => (
              <div key={payment.id} className="flex justify-between">
                <span>{payment.method}</span>
                <span>{formatMoney(Number(payment.amount))}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
