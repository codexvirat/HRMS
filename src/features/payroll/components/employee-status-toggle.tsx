'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { setEmployeeStatus } from '../actions/employee.action';

export function EmployeeStatusToggle({
  employeeId,
  status,
}: {
  employeeId: string;
  status: 'ACTIVE' | 'INACTIVE';
}) {
  const [pending, startTransition] = useTransition();
  const nextStatus = status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

  function handleClick() {
    startTransition(async () => {
      const result = await setEmployeeStatus(employeeId, nextStatus);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Updating...' : nextStatus === 'INACTIVE' ? 'Deactivate' : 'Reactivate'}
    </Button>
  );
}
