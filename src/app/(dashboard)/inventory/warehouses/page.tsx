import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteWarehouse } from '@/features/inventory/actions/warehouse.action';
import { WarehouseFormDialog } from '@/features/inventory/components/warehouse-form-dialog';
import { getWarehouses } from '@/features/inventory/data/warehouses';

export default async function WarehousesPage() {
  const organizationId = await requireActiveOrganizationId();
  const warehouses = await getWarehouses(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{warehouses.length} warehouses</p>
        <WarehouseFormDialog />
      </div>

      {warehouses.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No warehouses yet. The first warehouse you add becomes the default location used for
          receiving stock and kitchen consumption.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {warehouses.map((warehouse, index) => (
            <Card key={warehouse.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle>{warehouse.name}</CardTitle>
                {index === 0 && <span className="text-muted-foreground text-xs">Default</span>}
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <p className="text-muted-foreground text-sm">
                  {warehouse.location || 'No location set'}
                </p>
                <DeleteButton
                  action={deleteWarehouse.bind(null, warehouse.id)}
                  confirmMessage={`Delete warehouse "${warehouse.name}"?`}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
