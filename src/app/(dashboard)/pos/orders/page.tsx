import Link from 'next/link';
import { formatMoney } from '@/lib/money';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { computeOrderTotals, getActiveOrders } from '@/features/pos/data/orders';

const TYPE_LABELS: Record<string, string> = {
  DINE_IN: 'Dine-in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

export default async function OrdersPage() {
  const organizationId = await requireActiveOrganizationId();
  const orders = await getActiveOrders(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{orders.length} open orders</p>
        <Button nativeButton={false} render={<Link href="/pos/orders/new" />}>
          New order
        </Button>
      </div>

      {orders.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No open orders.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => {
            const totals = computeOrderTotals({ ...order, payments: [] });
            const tableNames = order.tables.map((t) => t.table.name).join(', ');
            return (
              <Link key={order.id} href={`/pos/orders/${order.id}`}>
                <Card className="hover:border-primary/50 h-full transition-colors">
                  <CardHeader>
                    <CardTitle>
                      {TYPE_LABELS[order.type]}
                      {tableNames ? ` · ${tableNames}` : ''}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {order.items.length} item{order.items.length === 1 ? '' : 's'}
                    </span>
                    <span className="font-medium">{formatMoney(totals.subtotal)}</span>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
