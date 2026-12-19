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
import {
  NeedsAttentionBadge,
  ReservationSourceBadge,
} from '@/features/pms/components/reservation-source-badge';
import { ReservationStatusBadge } from '@/features/pms/components/reservation-status-badge';
import { getReservations } from '@/features/pms/data/reservations';

export default async function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ attention?: string }>;
}) {
  const organizationId = await requireActiveOrganizationId();
  const { attention } = await searchParams;
  const attentionOnly = attention === '1';
  const reservations = await getReservations(organizationId, { needsAttention: attentionOnly });

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <p className="text-muted-foreground text-sm">
            {reservations.length} {attentionOnly ? 'needing attention' : 'reservations'}
          </p>
          <Button
            variant={attentionOnly ? 'secondary' : 'outline'}
            size="sm"
            nativeButton={false}
            render={
              <Link href={attentionOnly ? '/pms/reservations' : '/pms/reservations?attention=1'} />
            }
          >
            {attentionOnly ? 'Show all' : 'Needs attention only'}
          </Button>
        </div>
        <Button nativeButton={false} render={<Link href="/pms/reservations/new" />}>
          New reservation
        </Button>
      </div>

      {reservations.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          {attentionOnly ? 'Nothing needs attention.' : 'No reservations yet.'}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Guest</TableHead>
              <TableHead>Room</TableHead>
              <TableHead>Check-in</TableHead>
              <TableHead>Check-out</TableHead>
              <TableHead>Rate/night</TableHead>
              <TableHead>Source</TableHead>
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
                  {reservation.room ? (
                    ` · ${reservation.room.number}`
                  ) : (
                    <span className="text-muted-foreground"> · unassigned</span>
                  )}
                </TableCell>
                <TableCell>{new Date(reservation.checkInDate).toLocaleDateString()}</TableCell>
                <TableCell>{new Date(reservation.checkOutDate).toLocaleDateString()}</TableCell>
                <TableCell>${Number(reservation.rateSnapshot).toFixed(2)}</TableCell>
                <TableCell>
                  <ReservationSourceBadge
                    source={reservation.source}
                    channelName={reservation.channelName}
                  />
                  {reservation.externalBookingId && (
                    <p className="text-muted-foreground mt-1 font-mono text-xs">
                      {reservation.externalBookingId}
                      {reservation.payAtHotel === true
                        ? ' · pay at hotel'
                        : reservation.payAtHotel === false
                          ? ' · prepaid'
                          : ''}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <ReservationStatusBadge status={reservation.status} />
                    {reservation.needsAttention && <NeedsAttentionBadge />}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
