'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { toggleInventoryItemActive } from '../actions/item.action';

export function ItemActiveToggle({ itemId, isActive }: { itemId: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await toggleInventoryItemActive(itemId, !isActive);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {isActive ? 'Active' : 'Inactive'}
    </Button>
  );
}
