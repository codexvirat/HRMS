'use client';

import { useState, useTransition } from 'react';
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
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { updateGuestBlacklist } from '../actions/guest.action';

export function BlacklistToggle({
  guestId,
  blacklisted,
}: {
  guestId: string;
  blacklisted: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(nextBlacklisted: boolean) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('blacklisted', String(nextBlacklisted));
      formData.set('blacklistReason', reason);
      const result = await updateGuestBlacklist(guestId, null, formData);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
        return;
      }
      setOpen(false);
    });
  }

  if (blacklisted) {
    return (
      <Button variant="outline" size="sm" onClick={() => submit(false)} disabled={pending}>
        {pending ? 'Removing...' : 'Remove from blacklist'}
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" size="sm" />}>
        Blacklist guest
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Blacklist guest</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="blacklist-reason">Reason</Label>
            <Textarea
              id="blacklist-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              onClick={() => submit(true)}
              variant="destructive"
              disabled={pending}
              className="w-full"
            >
              {pending ? 'Saving...' : 'Blacklist guest'}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
