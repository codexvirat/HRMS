'use client';

import { X } from 'lucide-react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { removeOrderItem } from '../actions/order.action';

export function RemoveOrderItemButton({
  orderId,
  orderItemId,
}: {
  orderId: string;
  orderItemId: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await removeOrderItem(orderId, orderItemId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="ghost" size="icon-sm" onClick={handleClick} disabled={pending}>
      <X />
      <span className="sr-only">Remove</span>
    </Button>
  );
}
