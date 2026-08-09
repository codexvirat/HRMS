'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { markPayslipPaid } from '../actions/payroll-run.action';

export function MarkPaidButton({ payslipId }: { payslipId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await markPayslipPaid(payslipId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button onClick={handleClick} disabled={pending} size="sm" variant="outline">
      {pending ? 'Saving...' : 'Mark paid'}
    </Button>
  );
}
