'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import type { ActionResult } from '../actions/action-result';

export function DeleteButton({
  action,
  confirmMessage,
  label = 'Delete',
}: {
  action: () => Promise<ActionResult>;
  confirmMessage: string;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm(confirmMessage)) return;
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Deleting...' : label}
    </Button>
  );
}
