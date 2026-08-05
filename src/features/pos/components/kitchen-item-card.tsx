'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { advanceOrderItemStatus } from '../actions/kitchen.action';
import { OrderItemStatusBadge } from './order-item-status-badge';

const NEXT_LABEL: Record<string, string> = {
  PENDING: 'Start preparing',
  PREPARING: 'Mark ready',
  READY: 'Mark served',
};

export function KitchenItemCard({
  orderItemId,
  itemName,
  quantity,
  notes,
  status,
  destination,
}: {
  orderItemId: string;
  itemName: string;
  quantity: number;
  notes: string | null;
  status: string;
  destination: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleAdvance() {
    startTransition(async () => {
      const result = await advanceOrderItemStatus(orderItemId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div>
        <p className="font-medium">
          {quantity} x {itemName}
        </p>
        <p className="text-muted-foreground text-xs">{destination}</p>
        {notes && <p className="text-muted-foreground text-xs">Note: {notes}</p>}
      </div>
      <div className="flex items-center gap-2">
        <OrderItemStatusBadge status={status} />
        <Button size="sm" onClick={handleAdvance} disabled={pending}>
          {pending ? 'Saving...' : NEXT_LABEL[status]}
        </Button>
      </div>
    </div>
  );
}
