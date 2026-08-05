import { BedDouble } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

export function RoomStatusCard({ roomStatus }: { roomStatus: DashboardData['roomStatus'] }) {
  const total =
    roomStatus.available + roomStatus.occupied + roomStatus.cleaning + roomStatus.maintenance;

  const rows = [
    { label: 'Available', value: roomStatus.available, className: 'bg-emerald-500' },
    { label: 'Occupied', value: roomStatus.occupied, className: 'bg-primary' },
    { label: 'Cleaning', value: roomStatus.cleaning, className: 'bg-amber-500' },
    { label: 'Maintenance', value: roomStatus.maintenance, className: 'bg-destructive' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Room status</CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <EmptyState
            icon={BedDouble}
            title="No rooms yet"
            description="Room status appears here once Hotel PMS is set up."
          />
        ) : (
          <div className="grid gap-3">
            {rows.map((row) => (
              <div key={row.label} className="flex items-center gap-2 text-sm">
                <span className={`size-2 rounded-full ${row.className}`} />
                <span className="text-muted-foreground flex-1">{row.label}</span>
                <span className="font-medium">{row.value}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
