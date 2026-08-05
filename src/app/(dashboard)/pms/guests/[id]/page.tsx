import { notFound } from 'next/navigation';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { BlacklistToggle } from '@/features/pms/components/blacklist-toggle';
import { ReservationStatusBadge } from '@/features/pms/components/reservation-status-badge';
import { getGuestById } from '@/features/pms/data/guests';

export default async function GuestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const guest = await getGuestById(organizationId, id);

  if (!guest) {
    notFound();
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">{guest.name}</h2>
          <p className="text-muted-foreground text-sm">
            {guest.email || '—'} &middot; {guest.phone || '—'}
          </p>
        </div>
        <BlacklistToggle guestId={guest.id} blacklisted={guest.blacklisted} />
      </div>

      {guest.blacklisted && guest.blacklistReason && (
        <Card className="border-destructive/50">
          <CardContent className="pt-6 text-sm">
            <span className="font-medium">Blacklist reason: </span>
            {guest.blacklistReason}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Loyalty points</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{guest.loyaltyPoints}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>ID proof</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {guest.idProofType ? `${guest.idProofType}: ${guest.idProofNumber}` : 'Not on file'}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Reservations</CardTitle>
        </CardHeader>
        <CardContent>
          {guest.reservations.length === 0 ? (
            <p className="text-muted-foreground text-sm">No reservations yet.</p>
          ) : (
            <ul className="grid gap-3">
              {guest.reservations.map((reservation) => (
                <li key={reservation.id} className="flex items-center justify-between text-sm">
                  <Link href={`/pms/reservations/${reservation.id}`} className="hover:underline">
                    {reservation.roomType.name}
                    {reservation.room ? ` · Room ${reservation.room.number}` : ''} —{' '}
                    {new Date(reservation.checkInDate).toLocaleDateString()} to{' '}
                    {new Date(reservation.checkOutDate).toLocaleDateString()}
                  </Link>
                  <ReservationStatusBadge status={reservation.status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          {guest.feedback.length === 0 ? (
            <p className="text-muted-foreground text-sm">No feedback yet.</p>
          ) : (
            <ul className="grid gap-3">
              {guest.feedback.map((entry) => (
                <li key={entry.id} className="text-sm">
                  <Badge variant="secondary">{entry.rating} / 5</Badge>
                  {entry.comment && <span className="ml-2">{entry.comment}</span>}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
