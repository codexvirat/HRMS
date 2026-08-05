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

import { createSubscription, updateSubscription } from '../actions/subscription.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface PlanOption {
  id: string;
  name: string;
}

interface ExistingSubscription {
  id: string;
  planId: string;
  status: string;
  currentPeriodEnd: Date;
}

export function SubscriptionFormDialog({
  organizationId,
  organizationName,
  plans,
  subscription,
}: {
  organizationId: string;
  organizationName: string;
  plans: PlanOption[];
  subscription?: ExistingSubscription;
}) {
  const [open, setOpen] = useState(false);
  const boundAction = subscription
    ? updateSubscription.bind(null, subscription.id)
    : createSubscription.bind(null, organizationId);
  const [state, formAction, pending] = useActionState(boundAction, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  const defaultDate = subscription
    ? new Date(subscription.currentPeriodEnd).toISOString().slice(0, 10)
    : undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          subscription ? (
            <Button variant="ghost" size="sm">
              Edit
            </Button>
          ) : (
            <Button size="sm">Assign plan</Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {subscription ? 'Edit subscription' : 'Assign plan'} — {organizationName}
          </DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="sub-plan">Plan</Label>
            <Select name="planId" defaultValue={subscription?.planId} required>
              <SelectTrigger id="sub-plan" className="w-full">
                <SelectValue placeholder="Select a plan" />
              </SelectTrigger>
              <SelectContent>
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state?.fieldErrors?.planId && (
              <p className="text-destructive text-xs">{state.fieldErrors.planId[0]}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="sub-status">Status</Label>
            <Select name="status" defaultValue={subscription?.status ?? 'TRIALING'} required>
              <SelectTrigger id="sub-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TRIALING">Trialing</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="PAST_DUE">Past due</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            {state?.fieldErrors?.status && (
              <p className="text-destructive text-xs">{state.fieldErrors.status[0]}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="sub-period-end">Current period end</Label>
            <Input
              id="sub-period-end"
              name="currentPeriodEnd"
              type="date"
              defaultValue={defaultDate}
              required
            />
            {state?.fieldErrors?.currentPeriodEnd && (
              <p className="text-destructive text-xs">{state.fieldErrors.currentPeriodEnd[0]}</p>
            )}
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : subscription ? 'Save changes' : 'Assign plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
