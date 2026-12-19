'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { clearAttention } from '../actions/reservation.action';

export function AttentionBanner({
  reservationId,
  reason,
}: {
  reservationId: string;
  reason: string | null;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="border-destructive/40 bg-destructive/5 flex items-start justify-between gap-4 rounded-lg border p-3 text-sm">
      <div>
        <p className="text-destructive font-medium">Needs attention</p>
        <p>{reason ?? 'Flagged for review.'}</p>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await clearAttention(reservationId);
            if (!result.success) toast.error(result.error ?? 'Something went wrong.');
          })
        }
      >
        Mark resolved
      </Button>
    </div>
  );
}
