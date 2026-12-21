'use client';

import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';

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

import { saveStation } from '../actions/station.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function StationFormDialog({
  station,
  printers,
}: {
  station?: { id: string; name: string; printerId: string | null };
  printers: { id: string; name: string; ipAddress: string; type: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(saveStation, initialState);

  useEffect(() => {
    if (state?.success) {
      toast.success('Station saved.');
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          station ? (
            <Button variant="outline" size="sm">
              Edit
            </Button>
          ) : (
            <Button variant="outline">Add station</Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{station ? `Edit ${station.name}` : 'New KOT station'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          {station && <input type="hidden" name="id" value={station.id} />}
          <div className="grid gap-1.5">
            <Label htmlFor="st-name">Station name</Label>
            <Input
              id="st-name"
              name="name"
              defaultValue={station?.name}
              placeholder="Kitchen / Bar"
            />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="st-printer">Printer</Label>
            <select
              id="st-printer"
              name="printerId"
              defaultValue={station?.printerId ?? ''}
              className="border-input dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2.5 text-sm"
            >
              <option value="">No printer (print from the browser)</option>
              {printers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.ipAddress}
                </option>
              ))}
            </select>
            <p className="text-muted-foreground text-xs">
              Add network printers under Integrations → Printers.
            </p>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save station'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
