'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { updatePayslipDeductions } from '../actions/payroll-run.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function PayslipDeductionsForm({
  payslipId,
  deductions,
  editable,
}: {
  payslipId: string;
  deductions: number;
  editable: boolean;
}) {
  const action = updatePayslipDeductions.bind(null, payslipId);
  const [state, formAction, pending] = useActionState(action, initialState);

  useEffect(() => {
    if (state?.success) {
      toast.success('Deductions updated.');
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state]);

  if (!editable) {
    return <span>{deductions.toFixed(2)}</span>;
  }

  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <Input
        name="deductions"
        type="number"
        step="0.01"
        min="0"
        defaultValue={deductions.toFixed(2)}
        className="w-24"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? '...' : 'Save'}
      </Button>
    </form>
  );
}
