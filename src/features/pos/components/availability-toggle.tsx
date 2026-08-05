'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { toggleMenuItemAvailability } from '../actions/menu-item.action';

export function AvailabilityToggle({
  menuItemId,
  isAvailable,
}: {
  menuItemId: string;
  isAvailable: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await toggleMenuItemAvailability(menuItemId, !isAvailable);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {isAvailable ? 'Available' : 'Unavailable'}
    </Button>
  );
}
