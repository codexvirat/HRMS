import { PackageSearch } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

export function InventoryAlertsCard({ alerts }: { alerts: DashboardData['inventoryAlerts'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Inventory alerts</CardTitle>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title="No alerts"
            description="Low-stock alerts appear here once Inventory ERP is set up."
          />
        ) : (
          <ul className="grid gap-3">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex items-center justify-between text-sm">
                <span>{alert.item}</span>
                <span className="text-muted-foreground">{alert.quantity} left</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
