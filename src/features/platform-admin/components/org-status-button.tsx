'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { reactivateOrganization, suspendOrganization } from '../actions/organization.action';

export function OrgStatusButton({
  organizationId,
  organizationName,
  status,
}: {
  organizationId: string;
  organizationName: string;
  status: string;
}) {
  const [pending, startTransition] = useTransition();
  const isSuspended = status === 'SUSPENDED';

  function handleClick() {
    const confirmMessage = isSuspended
      ? `Reactivate "${organizationName}"? Its members will regain access immediately.`
      : `Suspend "${organizationName}"? Its members will lose access immediately.`;
    if (!window.confirm(confirmMessage)) return;

    startTransition(async () => {
      const result = isSuspended
        ? await reactivateOrganization(organizationId)
        : await suspendOrganization(organizationId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button
      variant={isSuspended ? 'outline' : 'destructive'}
      size="sm"
      onClick={handleClick}
      disabled={pending}
    >
      {pending ? 'Working...' : isSuspended ? 'Reactivate' : 'Suspend'}
    </Button>
  );
}
