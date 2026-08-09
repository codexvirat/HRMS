'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { finalizePayrollRun } from '../actions/payroll-run.action';

export function FinalizeRunButton({ runId }: { runId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm('Finalize this payroll run? Deductions can no longer be edited after.')) {
      return;
    }
    startTransition(async () => {
      const result = await finalizePayrollRun(runId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button onClick={handleClick} disabled={pending}>
      {pending ? 'Finalizing...' : 'Finalize run'}
    </Button>
  );
}
