import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getInventoryForecast } from '@/features/ai/data/inventory-forecast';

export default async function InventoryForecastPage() {
  const organizationId = await requireActiveOrganizationId();
  const items = await getInventoryForecast(organizationId);
  const atRiskCount = items.filter((item) => item.atRisk).length;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            Inventory forecast{' '}
            {atRiskCount > 0 && (
              <Badge variant="destructive" className="ml-2">
                {atRiskCount} at risk
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="text-muted-foreground text-sm">No active inventory items yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Current stock</TableHead>
                  <TableHead className="text-right">Reorder level</TableHead>
                  <TableHead className="text-right">Daily consumption</TableHead>
                  <TableHead className="text-right">Days until stockout</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.itemId}>
                    <TableCell>
                      <div className="font-medium">{item.itemName}</div>
                      <div className="text-muted-foreground text-xs">{item.sku}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      {item.currentQuantity.toFixed(2)} {item.unitSymbol}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.reorderLevel.toFixed(2)} {item.unitSymbol}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.dailyConsumptionRate > 0
                        ? `${item.dailyConsumptionRate.toFixed(2)} ${item.unitSymbol}/day`
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.daysUntilStockout === null ? (
                        <span className="text-muted-foreground">Not depleting</span>
                      ) : (
                        <span className={item.atRisk ? 'text-destructive font-medium' : undefined}>
                          {Math.round(item.daysUntilStockout)} day
                          {Math.round(item.daysUntilStockout) === 1 ? '' : 's'}
                          {item.atRisk && (
                            <Badge variant="destructive" className="ml-2">
                              At risk
                            </Badge>
                          )}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        render={<Link href="/inventory/purchase-orders/new" />}
                      >
                        Create PO
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
