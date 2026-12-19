'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import {
  cancelReservation,
  checkInReservation,
  checkOutReservation,
  markNoShow,
} from '../actions/reservation.action';

export function ReservationActions({
  reservationId,
  status,
  canMarkNoShow = false,
}: {
  reservationId: string;
  status: string;
  /** Confirmed and the arrival date has come. */
  canMarkNoShow?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function run(action: (id: string) => Promise<{ success: boolean; error?: string }>) {
    startTransition(async () => {
      const result = await action(reservationId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  if (status === 'CONFIRMED') {
    return (
      <div className="flex gap-2">
        <Button onClick={() => run(checkInReservation)} disabled={pending}>
          {pending ? 'Checking in...' : 'Check in'}
        </Button>
        <Button variant="outline" onClick={() => run(cancelReservation)} disabled={pending}>
          Cancel reservation
        </Button>
        {canMarkNoShow && (
          <Button variant="outline" onClick={() => run(markNoShow)} disabled={pending}>
            Mark no-show
          </Button>
        )}
      </div>
    );
  }

  if (status === 'CHECKED_IN') {
    return (
      <div className="flex gap-2">
        <Button onClick={() => run(checkOutReservation)} disabled={pending}>
          {pending ? 'Checking out...' : 'Check out'}
        </Button>
        <Button variant="outline" onClick={() => run(cancelReservation)} disabled={pending}>
          Cancel reservation
        </Button>
      </div>
    );
  }

  return null;
}
