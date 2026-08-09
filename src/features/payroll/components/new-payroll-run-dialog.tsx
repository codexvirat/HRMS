'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { createPayrollRun } from '../actions/payroll-run.action';
import type { CreatePayrollRunResult } from '../actions/payroll-run.action';

const initialState: CreatePayrollRunResult | null = null;

export function NewPayrollRunDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createPayrollRun, initialState);

  useEffect(() => {
    if (state?.success && state.runId) {
      setOpen(false);
      router.push(`/payroll/runs/${state.runId}`);
    }
  }, [state, router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>New payroll run</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New payroll run</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="run-start">Period start</Label>
              <Input id="run-start" name="periodStart" type="date" required />
              {state?.fieldErrors?.periodStart && (
                <p className="text-destructive text-xs">{state.fieldErrors.periodStart[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="run-end">Period end</Label>
              <Input id="run-end" name="periodEnd" type="date" required />
              {state?.fieldErrors?.periodEnd && (
                <p className="text-destructive text-xs">{state.fieldErrors.periodEnd[0]}</p>
              )}
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            Generates a draft payslip for every active employee, computed from attendance marked in
            this period.
          </p>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Generating...' : 'Generate payslips'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
