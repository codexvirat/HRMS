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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { createChannelConnection } from '../actions/channel-connection.action';
import { CHANNEL_LABELS } from '../data/channel-labels';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function ChannelConnectionFormDialog({
  availableChannels,
}: {
  availableChannels: (keyof typeof CHANNEL_LABELS)[];
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createChannelConnection, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  if (availableChannels.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add channel</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add channel</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="channel-type">Channel</Label>
            <Select name="channel" defaultValue={availableChannels[0]} required>
              <SelectTrigger id="channel-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableChannels.map((channel) => (
                  <SelectItem key={channel} value={channel}>
                    {CHANNEL_LABELS[channel]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.channel && (
              <p className="text-destructive text-xs">{state.fieldErrors.channel[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Adding...' : 'Add channel'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
