import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getStockValuation } from '@/features/inventory/data/valuation';

export default async function ValuationPage() {
  const organizationId = await requireActiveOrganizationId();
  const valuation = await getStockValuation(organizationId);

  return (
    <div className="grid gap-4">
      <Card className="max-w-xs">
        <CardHeader>
          <CardTitle>Total stock value</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold">${valuation.total.toFixed(2)}</p>
        </CardContent>
      </Card>

      {valuation.rows.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No stock on hand yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Warehouse</TableHead>
              <TableHead>Quantity</TableHead>
              <TableHead>Avg. cost</TableHead>
              <TableHead>Value</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {valuation.rows.map((row) => (
              <TableRow key={`${row.itemId}-${row.warehouseId}`}>
                <TableCell>
                  {row.itemName} <span className="text-muted-foreground text-xs">{row.sku}</span>
                </TableCell>
                <TableCell>{row.warehouseName}</TableCell>
                <TableCell>{row.quantity}</TableCell>
                <TableCell>${row.avgCost.toFixed(2)}</TableCell>
                <TableCell>${row.value.toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={4}>Total</TableCell>
              <TableCell>${valuation.total.toFixed(2)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </div>
  );
}
