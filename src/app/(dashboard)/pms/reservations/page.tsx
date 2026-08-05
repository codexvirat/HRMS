import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { ReservationStatusBadge } from '@/features/pms/components/reservation-status-badge';
import { getReservations } from '@/features/pms/data/reservations';

export default async function ReservationsPage() {
  const organizationId = await requireActiveOrganizationId();
  const reservations = await getReservations(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{reservations.length} reservations</p>
        <Button nativeButton={false} render={<Link href="/pms/reservations/new" />}>
          New reservation
        </Button>
      </div>

      {reservations.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No reservations yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Guest</TableHead>
              <TableHead>Room</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Check-out</TableHead>
              <TableHead>Rate/night</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reservations.map((reservation) => (
              <TableRow key={reservation.id}>
                <TableCell className="font-medium">
                  <Link href={`/pms/reservations/${reservation.id}`} className="hover:underline">
                    {reservation.guest.name}
                  </Link>
                </TableCell>
                <TableCell>
                  {reservation.roomType.name}
                  {reservation.room ? ` · ${reservation.room.number}` : ''}
                </TableCell>
                <TableCell>{new Date(reservation.checkInDate).toLocaleDateString()}</TableCell>
                <TableCell>{new Date(reservation.checkOutDate).toLocaleDateString()}</TableCell>
                <TableCell>${Number(reservation.rateSnapshot).toFixed(2)}</TableCell>
                <TableCell>
                  <ReservationStatusBadge status={reservation.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
