import { CalendarClock } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

export function ReservationsCard({
  reservations,
}: {
  reservations: DashboardData['reservations'];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming reservations</CardTitle>
      </CardHeader>
      <CardContent>
        {reservations.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No reservations yet"
            description="Reservations appear here once Hotel PMS is set up."
          />
        ) : (
          <ul className="grid gap-3">
            {reservations.map((reservation) => (
              <li key={reservation.id} className="flex items-center justify-between text-sm">
                <span>{reservation.guestName}</span>
                <span className="text-muted-foreground">{reservation.checkIn}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
