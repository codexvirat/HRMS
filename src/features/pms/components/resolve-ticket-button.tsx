'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { resolveMaintenanceTicket } from '../actions/maintenance.action';

export function ResolveTicketButton({ ticketId }: { ticketId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await resolveMaintenanceTicket(ticketId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button size="sm" variant="outline" onClick={handleClick} disabled={pending}>
      {pending ? 'Resolving...' : 'Resolve'}
    </Button>
  );
}
