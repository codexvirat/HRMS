import { notFound } from 'next/navigation';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getReservationById } from '@/features/pms/data/reservations';
import { GuestFeedbackForm } from '@/features/pms/components/guest-feedback-form';
import { ReservationActions } from '@/features/pms/components/reservation-actions';
import { ReservationStatusBadge } from '@/features/pms/components/reservation-status-badge';

export default async function ReservationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const reservation = await getReservationById(organizationId, id);

  if (!reservation) {
    notFound();
  }

  return (
    <div className="grid max-w-2xl gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">
            <Link href={`/pms/guests/${reservation.guest.id}`} className="hover:underline">
              {reservation.guest.name}
            </Link>
          </h2>
          <p className="text-muted-foreground text-sm">
            {reservation.roomType.name}
            {reservation.room ? ` · Room ${reservation.room.number}` : ''}
          </p>
        </div>
        <ReservationStatusBadge status={reservation.status} />
      </div>

      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-muted-foreground">Check-in</p>
          <p>{new Date(reservation.checkInDate).toLocaleDateString()}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Check-out</p>
          <p>{new Date(reservation.checkOutDate).toLocaleDateString()}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Guests</p>
          <p>
            {reservation.adults} adult{reservation.adults === 1 ? '' : 's'}
            {reservation.children > 0 ? `, ${reservation.children} children` : ''}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Rate / night</p>
          <p>${Number(reservation.rateSnapshot).toFixed(2)}</p>
        </div>
      </div>

      {reservation.notes && (
        <div className="text-sm">
          <p className="text-muted-foreground">Notes</p>
          <p>{reservation.notes}</p>
        </div>
      )}

      <ReservationActions reservationId={reservation.id} status={reservation.status} />

      {reservation.invoice && (
        <Card>
          <CardHeader>
            <CardTitle>
              Invoice {reservation.invoice.invoiceNumber}
              <Badge variant="secondary" className="ml-2">
                {reservation.invoice.status}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {reservation.invoice.lineItems.map((item) => (
              <div key={item.id} className="flex justify-between">
                <span>
                  {item.description} (x{item.quantity})
                </span>
                <span>${Number(item.amount).toFixed(2)}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t pt-2 font-medium">
              <span>Total</span>
              <span>${Number(reservation.invoice.total).toFixed(2)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {reservation.status === 'CHECKED_OUT' && (
        <Card>
          <CardHeader>
            <CardTitle>Guest feedback</CardTitle>
          </CardHeader>
          <CardContent>
            {reservation.feedback ? (
              <div className="text-sm">
                <Badge variant="secondary">{reservation.feedback.rating} / 5</Badge>
                {reservation.feedback.comment && (
                  <p className="mt-2">{reservation.feedback.comment}</p>
                )}
              </div>
            ) : (
              <GuestFeedbackForm reservationId={reservation.id} />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
