'use client';

import { useActionState, useEffect, useState } from 'react';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { createEmployee } from '../actions/employee.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function EmployeeFormDialog({
  members,
}: {
  members: { id: string; name: string | null; email: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createEmployee, initialState);
  const canCreate = members.length > 0;

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            disabled={!canCreate}
            title={canCreate ? undefined : 'Every org member is already an employee'}
          >
            Add employee
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add employee</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="emp-member">Member</Label>
            <Select name="memberId" required>
              <SelectTrigger id="emp-member" className="w-full">
                <SelectValue placeholder="Select member" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name ?? m.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.memberId && (
              <p className="text-destructive text-xs">{state.fieldErrors.memberId[0]}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="emp-code">Employee code</Label>
              <Input id="emp-code" name="employeeCode" placeholder="EMP-001" required />
              {state?.fieldErrors?.employeeCode && (
                <p className="text-destructive text-xs">{state.fieldErrors.employeeCode[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="emp-title">Job title</Label>
              <Input id="emp-title" name="jobTitle" placeholder="Front desk executive" required />
              {state?.fieldErrors?.jobTitle && (
                <p className="text-destructive text-xs">{state.fieldErrors.jobTitle[0]}</p>
              )}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="emp-department">Department (optional)</Label>
            <Input id="emp-department" name="department" placeholder="Front office" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="emp-employment-type">Employment type</Label>
              <Select name="employmentType" defaultValue="FULL_TIME" required>
                <SelectTrigger id="emp-employment-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FULL_TIME">Full-time</SelectItem>
                  <SelectItem value="PART_TIME">Part-time</SelectItem>
                  <SelectItem value="CONTRACT">Contract</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="emp-hire-date">Hire date</Label>
              <Input id="emp-hire-date" name="hireDate" type="date" required />
              {state?.fieldErrors?.hireDate && (
                <p className="text-destructive text-xs">{state.fieldErrors.hireDate[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="emp-pay-type">Pay type</Label>
              <Select name="payType" defaultValue="MONTHLY" required>
                <SelectTrigger id="emp-pay-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Monthly salary</SelectItem>
                  <SelectItem value="HOURLY">Hourly wage</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="emp-pay-rate">Pay rate</Label>
              <Input id="emp-pay-rate" name="payRate" type="number" step="0.01" min="0" required />
              {state?.fieldErrors?.payRate && (
                <p className="text-destructive text-xs">{state.fieldErrors.payRate[0]}</p>
              )}
            </div>
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add employee'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
