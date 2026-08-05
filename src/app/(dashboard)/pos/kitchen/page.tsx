import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { KitchenItemCard } from '@/features/pos/components/kitchen-item-card';
import { getKitchenItems } from '@/features/pos/data/orders';

const TYPE_LABELS: Record<string, string> = {
  DINE_IN: 'Dine-in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

const COLUMNS = [
  { status: 'PENDING', title: 'Pending' },
  { status: 'PREPARING', title: 'Preparing' },
  { status: 'READY', title: 'Ready to serve' },
] as const;

export default async function KitchenPage() {
  const organizationId = await requireActiveOrganizationId();
  const items = await getKitchenItems(organizationId);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {COLUMNS.map((column) => {
        const columnItems = items.filter((item) => item.status === column.status);
        return (
          <div key={column.status} className="grid gap-3">
            <h3 className="text-sm font-semibold">
              {column.title} ({columnItems.length})
            </h3>
            {columnItems.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nothing here.</p>
            ) : (
              columnItems.map((item) => {
                const tableNames = item.order.tables.map((t) => t.table.name).join(', ');
                const destination = tableNames
                  ? `${TYPE_LABELS[item.order.type]} · ${tableNames}`
                  : TYPE_LABELS[item.order.type];
                return (
                  <KitchenItemCard
                    key={item.id}
                    orderItemId={item.id}
                    itemName={item.menuItem.name}
                    quantity={item.quantity}
                    notes={item.notes}
                    status={item.status}
                    destination={destination}
                  />
                );
              })
            )}
          </div>
        );
      })}
    </div>
  );
}
