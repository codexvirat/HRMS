'use client';

import { useActionState, useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { assignShift } from '../actions/shift.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function AssignShiftForm({
  employees,
  shiftTemplates,
}: {
  employees: { id: string; label: string }[];
  shiftTemplates: { id: string; name: string; startTime: string; endTime: string }[];
}) {
  const [state, formAction, pending] = useActionState(assignShift, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
    }
  }, [state]);

  if (employees.length === 0 || shiftTemplates.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Add at least one employee and one shift template before assigning shifts.
      </p>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-4 items-end gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="assign-employee">Employee</Label>
        <Select name="employeeId" required>
          <SelectTrigger id="assign-employee" className="w-full">
            <SelectValue placeholder="Select employee" />
          </SelectTrigger>
          <SelectContent>
            {employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="assign-shift">Shift</Label>
        <Select name="shiftTemplateId" required>
          <SelectTrigger id="assign-shift" className="w-full">
            <SelectValue placeholder="Select shift" />
          </SelectTrigger>
          <SelectContent>
            {shiftTemplates.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name} ({s.startTime}–{s.endTime})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="assign-date">Date</Label>
        <Input id="assign-date" name="date" type="date" required />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? 'Assigning...' : 'Assign'}
      </Button>
      {state?.error && <p className="text-destructive col-span-4 text-sm">{state.error}</p>}
    </form>
  );
}
