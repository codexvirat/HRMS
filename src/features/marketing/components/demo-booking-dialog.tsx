'use client';

import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { submitDemoBooking } from '../actions/submit-demo-booking.action';
import type { ActionResult } from '../actions/submit-contact.action';

const initialState: ActionResult | null = null;

export function DemoBookingDialog({ trigger }: { trigger: React.ReactElement }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(submitDemoBooking, initialState);

  useEffect(() => {
    if (state?.success) {
      toast.success("Thanks! We'll be in touch to schedule your demo.");
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Book a demo</DialogTitle>
          <DialogDescription>
            Tell us a bit about your business and we&apos;ll set up a walkthrough.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="grid gap-4">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" />

          <div className="grid gap-1.5">
            <Label htmlFor="demo-name">Name</Label>
            <Input id="demo-name" name="name" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="demo-email">Email</Label>
            <Input id="demo-email" name="email" type="email" required />
            {state?.fieldErrors?.email && (
              <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="demo-company">Company</Label>
              <Input id="demo-company" name="company" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="demo-phone">Phone</Label>
              <Input id="demo-phone" name="phone" />
              {state?.fieldErrors?.phone && (
                <p className="text-destructive text-xs">{state.fieldErrors.phone[0]}</p>
              )}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="demo-notes">What are you looking for?</Label>
            <Textarea id="demo-notes" name="notes" rows={3} />
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Sending...' : 'Request demo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
