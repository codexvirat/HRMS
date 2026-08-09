'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TableCell, TableRow } from '@/components/ui/table';

import { markAttendance } from '../actions/attendance.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'LATE', label: 'Late' },
  { value: 'HALF_DAY', label: 'Half day' },
  { value: 'ON_LEAVE', label: 'On leave' },
];

export function AttendanceRow({
  employeeId,
  employeeLabel,
  date,
  existingStatus,
  existingNotes,
}: {
  employeeId: string;
  employeeLabel: string;
  date: string;
  existingStatus: string | null;
  existingNotes: string | null;
}) {
  const [state, formAction, pending] = useActionState(markAttendance, initialState);

  useEffect(() => {
    if (state?.success) {
      toast.success('Attendance saved.');
    } else if (state?.error) {
      toast.error(state.error);
    }
  }, [state]);

  return (
    <TableRow>
      <TableCell className="font-medium">{employeeLabel}</TableCell>
      <TableCell colSpan={3}>
        <form action={formAction} className="flex items-center gap-2">
          <input type="hidden" name="employeeId" value={employeeId} />
          <input type="hidden" name="date" value={date} />
          <Select name="status" defaultValue={existingStatus ?? 'PRESENT'}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            name="notes"
            placeholder="Notes (optional)"
            defaultValue={existingNotes ?? ''}
            className="max-w-xs"
          />
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            {pending ? 'Saving...' : 'Save'}
          </Button>
        </form>
      </TableCell>
    </TableRow>
  );
}
