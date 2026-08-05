import { Badge } from '@/components/ui/badge';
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
import { deleteInventoryItem } from '@/features/inventory/actions/item.action';
import { ItemActiveToggle } from '@/features/inventory/components/item-active-toggle';
import { ItemFormDialog } from '@/features/inventory/components/item-form-dialog';
import { getInventoryCategories } from '@/features/inventory/data/categories';
import { getInventoryItems } from '@/features/inventory/data/items';
import { getUnitsOfMeasure } from '@/features/inventory/data/units';

export default async function ItemsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [items, categories, units] = await Promise.all([
    getInventoryItems(organizationId),
    getInventoryCategories(organizationId),
    getUnitsOfMeasure(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{items.length} items</p>
        <ItemFormDialog categories={categories} units={units} />
      </div>

      {items.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No inventory items yet. Add a category and unit first, then add items.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>SKU</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>On hand</TableHead>
              <TableHead>Reorder level</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const totalQuantity = item.stockLevels.reduce(
                (sum, level) => sum + Number(level.quantity),
                0,
              );
              const isLow = totalQuantity <= Number(item.reorderLevel);
              return (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs">{item.sku}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.category.name}</TableCell>
                  <TableCell>{item.unit.symbol}</TableCell>
                  <TableCell>
                    {totalQuantity}
                    {isLow && (
                      <Badge variant="destructive" className="ml-2">
                        Low
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>{Number(item.reorderLevel)}</TableCell>
                  <TableCell>
                    <ItemActiveToggle itemId={item.id} isActive={item.isActive} />
                  </TableCell>
                  <TableCell>
                    <DeleteButton
                      action={deleteInventoryItem.bind(null, item.id)}
                      confirmMessage={`Delete item "${item.name}"?`}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
