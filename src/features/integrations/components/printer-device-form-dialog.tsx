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

import { createPrinterDevice } from '../actions/printer-device.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function PrinterDeviceFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createPrinterDevice, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add printer</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add printer</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="printer-name">Name</Label>
            <Input
              id="printer-name"
              name="name"
              placeholder="Front counter receipt printer"
              required
            />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="printer-type">Type</Label>
            <Select name="type" defaultValue="RECEIPT" required>
              <SelectTrigger id="printer-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="RECEIPT">Receipt</SelectItem>
                <SelectItem value="KITCHEN">Kitchen</SelectItem>
              </SelectContent>
            </Select>
            {state?.fieldErrors?.type && (
              <p className="text-destructive text-xs">{state.fieldErrors.type[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="printer-ip">IP address</Label>
              <Input id="printer-ip" name="ipAddress" placeholder="192.168.1.50" required />
              {state?.fieldErrors?.ipAddress && (
                <p className="text-destructive text-xs">{state.fieldErrors.ipAddress[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="printer-port">Port</Label>
              <Input id="printer-port" name="port" type="number" defaultValue={9100} />
              {state?.fieldErrors?.port && (
                <p className="text-destructive text-xs">{state.fieldErrors.port[0]}</p>
              )}
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Adding...' : 'Add printer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
