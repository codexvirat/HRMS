import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getStockLedger } from '@/features/inventory/data/stock-ledger';
import { getLowStockItems } from '@/features/inventory/data/stock-levels';
import { getStockValuation } from '@/features/inventory/data/valuation';

export default async function InventoryOverviewPage() {
  const organizationId = await requireActiveOrganizationId();
  const [lowStockItems, valuation, ledger] = await Promise.all([
    getLowStockItems(organizationId),
    getStockValuation(organizationId),
    getStockLedger(organizationId, { take: 10 }),
  ]);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Total stock value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">${valuation.total.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Items below reorder level</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{lowStockItems.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Low stock alerts</CardTitle>
          </CardHeader>
          <CardContent>
            {lowStockItems.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing below its reorder level.</p>
            ) : (
              <ul className="grid gap-3">
                {lowStockItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between text-sm">
                    <span>
                      {item.name} <span className="text-muted-foreground text-xs">{item.sku}</span>
                    </span>
                    <Badge variant="destructive">
                      {item.totalQuantity} {item.unitSymbol} left
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent stock activity</CardTitle>
          </CardHeader>
          <CardContent>
            {ledger.length === 0 ? (
              <p className="text-muted-foreground text-sm">No stock movements recorded yet.</p>
            ) : (
              <ul className="grid gap-3">
                {ledger.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between text-sm">
                    <div>
                      <p>
                        {entry.item.name}{' '}
                        <span className="text-muted-foreground text-xs">
                          {entry.warehouse.name}
                        </span>
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {entry.refType} · {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <Badge variant={entry.type === 'IN' ? 'default' : 'secondary'}>
                      {entry.type} {Number(entry.quantity)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
