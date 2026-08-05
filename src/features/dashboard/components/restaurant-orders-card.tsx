import { UtensilsCrossed } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

export function RestaurantOrdersCard({ orders }: { orders: DashboardData['restaurantOrders'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Restaurant orders</CardTitle>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No orders yet"
            description="Live orders appear here once Restaurant POS is set up."
          />
        ) : (
          <ul className="grid gap-3">
            {orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between text-sm">
                <span>{order.table}</span>
                <span className="text-muted-foreground">${order.total.toFixed(2)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
