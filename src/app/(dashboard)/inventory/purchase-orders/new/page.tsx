import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { PurchaseOrderForm } from '@/features/inventory/components/purchase-order-form';
import { getInventoryItemOptions } from '@/features/inventory/data/items';
import { getSuppliers } from '@/features/inventory/data/suppliers';

export default async function NewPurchaseOrderPage() {
  const organizationId = await requireActiveOrganizationId();
  const [suppliers, items] = await Promise.all([
    getSuppliers(organizationId),
    getInventoryItemOptions(organizationId),
  ]);

  return (
    <div className="grid gap-6">
      <h2 className="text-xl font-semibold">New purchase order</h2>
      {suppliers.length === 0 || items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Add at least one supplier and one inventory item before creating a purchase order.
        </p>
      ) : (
        <PurchaseOrderForm suppliers={suppliers} items={items} />
      )}
    </div>
  );
}
