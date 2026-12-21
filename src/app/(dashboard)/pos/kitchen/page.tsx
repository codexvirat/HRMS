import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { KitchenDisplay } from '@/features/pos/components/kitchen-display';
import { KitchenItemCard } from '@/features/pos/components/kitchen-item-card';
import { getKitchenItems } from '@/features/pos/data/orders';
import { getKitchenTickets } from '@/features/pos/data/running-orders';

const TYPE_LABELS: Record<string, string> = {
  DINE_IN: 'Dine-in',
  TAKEAWAY: 'Takeaway',
  DELIVERY: 'Delivery',
};

/**
 * Kitchen display. KOT tickets sent from Billing (every counter) are the
 * main view; items from orders still open on the older Orders screen are
 * listed underneath so nothing is missed while those finish.
 */
export default async function KitchenPage() {
  const organizationId = await requireActiveOrganizationId();
  const [tickets, legacyItems] = await Promise.all([
    getKitchenTickets(organizationId),
    getKitchenItems(organizationId),
  ]);

  return (
    <div className="grid gap-8">
      <KitchenDisplay tickets={tickets} />

      {legacyItems.length > 0 && (
        <section className="grid gap-3">
          <h3 className="text-sm font-semibold">From the old Orders screen</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {legacyItems.map((item) => {
              const tableNames = item.order.tables.map((t) => t.table.name).join(', ');
              return (
                <KitchenItemCard
                  key={item.id}
                  orderItemId={item.id}
                  itemName={item.menuItem.name}
                  quantity={item.quantity}
                  notes={item.notes}
                  status={item.status}
                  destination={
                    tableNames
                      ? `${TYPE_LABELS[item.order.type]} · ${tableNames}`
                      : TYPE_LABELS[item.order.type]
                  }
                />
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
