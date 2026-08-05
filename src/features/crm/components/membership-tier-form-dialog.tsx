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

import { createMembershipTier, updateMembershipTier } from '../actions/membership-tier.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function MembershipTierFormDialog({
  tier,
  trigger,
}: {
  tier?: {
    id: string;
    name: string;
    minPoints: number;
    discountPercent: number;
    sortOrder: number;
  };
  trigger?: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const action = tier ? updateMembershipTier.bind(null, tier.id) : createMembershipTier;
  const [state, formAction, pending] = useActionState(action, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger ?? <Button>Add tier</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tier ? 'Edit tier' : 'Add tier'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="tier-name">Name</Label>
            <Input
              id="tier-name"
              name="name"
              defaultValue={tier?.name}
              placeholder="Gold"
              required
            />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="tier-min-points">Min points</Label>
              <Input
                id="tier-min-points"
                name="minPoints"
                type="number"
                min="0"
                defaultValue={tier?.minPoints ?? 0}
                required
              />
              {state?.fieldErrors?.minPoints && (
                <p className="text-destructive text-xs">{state.fieldErrors.minPoints[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tier-discount">Discount %</Label>
              <Input
                id="tier-discount"
                name="discountPercent"
                type="number"
                step="0.01"
                min="0"
                max="100"
                defaultValue={tier?.discountPercent ?? 0}
              />
              {state?.fieldErrors?.discountPercent && (
                <p className="text-destructive text-xs">{state.fieldErrors.discountPercent[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="tier-sort">Sort order</Label>
              <Input
                id="tier-sort"
                name="sortOrder"
                type="number"
                min="0"
                defaultValue={tier?.sortOrder ?? 0}
              />
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : tier ? 'Save changes' : 'Add tier'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
