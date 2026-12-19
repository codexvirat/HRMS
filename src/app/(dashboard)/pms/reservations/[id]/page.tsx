import { notFound } from 'next/navigation';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getBankAccounts } from '@/features/finance/data/bank-accounts';
import { getAvailableRooms, getReservationById } from '@/features/pms/data/reservations';
import { toDateOnly } from '@/features/pms/data/stay-dates';
import { AssignRoomForm } from '@/features/pms/components/assign-room-form';
import { AttentionBanner } from '@/features/pms/components/attention-banner';
import { ReservationSourceBadge } from '@/features/pms/components/reservation-source-badge';
import { GuestFeedbackForm } from '@/features/pms/components/guest-feedback-form';
import { RecordPaymentDialog } from '@/features/pms/components/record-payment-dialog';
import { ReservationActions } from '@/features/pms/components/reservation-actions';
import { ReservationStatusBadge } from '@/features/pms/components/reservation-status-badge';

export default async function ReservationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const [reservation, bankAccounts] = await Promise.all([
    getReservationById(organizationId, id),
    getBankAccounts(organizationId),
  ]);

  if (!reservation) {
    notFound();
  }

  const isConfirmed = reservation.status === 'CONFIRMED';
  const freeRooms = isConfirmed
    ? await getAvailableRooms(
        organizationId,
        reservation.roomTypeId,
        reservation.checkInDate,
        reservation.checkOutDate,
        reservation.id,
      )
    : [];
  const canMarkNoShow =
    isConfirmed && toDateOnly(reservation.checkInDate) <= toDateOnly(new Date());
  const money = (value: unknown) =>
    Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const invoiceTotal = reservation.invoice ? Number(reservation.invoice.total) : 0;
  const invoicePaid = reservation.invoice
    ? reservation.invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0)
    : 0;
  const invoiceBalance = Math.max(0, invoiceTotal - invoicePaid);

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
            {reservation.room ? ` · Room ${reservation.room.number}` : ' · No room assigned'}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <ReservationSourceBadge
            source={reservation.source}
            channelName={reservation.channelName}
          />
          <ReservationStatusBadge status={reservation.status} />
        </div>
      </div>

      {reservation.needsAttention && (
        <AttentionBanner reservationId={reservation.id} reason={reservation.attentionReason} />
      )}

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

      {reservation.source === 'OTA' && (
        <div className="grid grid-cols-2 gap-4 rounded-lg border p-3 text-sm">
          <div>
            <p className="text-muted-foreground">OTA booking id</p>
            <p className="font-mono">{reservation.externalBookingId ?? '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Aiosell booking id</p>
            <p className="font-mono">{reservation.cmBookingId ?? '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Rate plan</p>
            <p className="font-mono">{reservation.ratePlanCode ?? '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Payment</p>
            <p>
              {reservation.payAtHotel === true
                ? 'Pay at hotel'
                : reservation.payAtHotel === false
                  ? 'Prepaid to OTA'
                  : 'Unknown'}
            </p>
          </div>
          {reservation.otaAmountAfterTax != null && (
            <div>
              <p className="text-muted-foreground">OTA amount (incl. tax)</p>
              <p>
                {money(reservation.otaAmountAfterTax)}
                {reservation.otaTax != null && (
                  <span className="text-muted-foreground text-xs">
                    {' '}
                    (tax {money(reservation.otaTax)})
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      )}

      {isConfirmed && (
        <div className="grid gap-2 text-sm">
          <p className="text-muted-foreground">
            {reservation.room ? 'Room' : 'Assign a room before check-in'}
          </p>
          <AssignRoomForm
            reservationId={reservation.id}
            currentRoomId={reservation.roomId}
            rooms={freeRooms.map((r) => ({ id: r.id, number: r.number }))}
          />
        </div>
      )}

      {reservation.notes && (
        <div className="text-sm">
          <p className="text-muted-foreground">Notes</p>
          <p>{reservation.notes}</p>
        </div>
      )}

      <ReservationActions
        reservationId={reservation.id}
        status={reservation.status}
        canMarkNoShow={canMarkNoShow}
      />

      {reservation.invoice && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>
              Invoice {reservation.invoice.invoiceNumber}
              <Badge variant="secondary" className="ml-2">
                {reservation.invoice.status}
              </Badge>
            </CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                render={<a href={`/api/pms/invoices/${reservation.invoice.id}/pdf`} />}
              >
                Download PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                render={<a href={`/api/pms/invoices/${reservation.invoice.id}/gst-einvoice`} />}
              >
                GST e-invoice (JSON)
              </Button>
            </div>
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
            {Number(reservation.invoice.taxTotal) > 0 && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">GST</span>
                <span>${Number(reservation.invoice.taxTotal).toFixed(2)}</span>
              </div>
            )}
            <div className="mt-2 flex justify-between border-t pt-2 font-medium">
              <span>Total</span>
              <span>${invoiceTotal.toFixed(2)}</span>
            </div>
            <p className="text-muted-foreground text-xs">
              The GST e-invoice export is the request payload for your GSP — generating a signed
              IRN/QR needs a GSP account, which isn&apos;t connected (same as Zoho Books under
              Integrations).
            </p>

            {reservation.invoice.payments.length > 0 && (
              <div className="mt-2 grid gap-1 border-t pt-2">
                <p className="text-muted-foreground">Payments</p>
                {reservation.invoice.payments.map((payment) => (
                  <div key={payment.id} className="flex justify-between text-xs">
                    <span>
                      {payment.method} · {new Date(payment.paidAt).toLocaleDateString()}
                    </span>
                    <span>${Number(payment.amount).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}

            {invoiceBalance > 0 && (
              <div className="mt-2 flex items-center justify-between border-t pt-2">
                <span>
                  Balance due <span className="font-medium">${invoiceBalance.toFixed(2)}</span>
                </span>
                <RecordPaymentDialog
                  invoiceId={reservation.invoice.id}
                  balance={invoiceBalance}
                  bankAccounts={bankAccounts}
                />
              </div>
            )}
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
