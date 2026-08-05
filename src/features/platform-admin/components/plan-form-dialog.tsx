'use client';

import { useActionState, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Textarea } from '@/components/ui/textarea';

import { createPlan, updatePlan } from '../actions/plan.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface EditablePlan {
  id: string;
  name: string;
  slug: string;
  priceMonthly: number;
  priceYearly: number;
  maxUsers: number | null;
  maxProperties: number | null;
  features: string[];
  isActive: boolean;
}

export function PlanFormDialog({ plan }: { plan?: EditablePlan }) {
  const [open, setOpen] = useState(false);
  const boundAction = plan ? updatePlan.bind(null, plan.id) : createPlan;
  const [state, formAction, pending] = useActionState(boundAction, initialState);

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          plan ? (
            <Button variant="ghost" size="sm">
              Edit
            </Button>
          ) : (
            <Button>Add plan</Button>
          )
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan ? 'Edit plan' : 'Add plan'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="plan-name">Name</Label>
              <Input id="plan-name" name="name" defaultValue={plan?.name} required />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plan-slug">Slug</Label>
              <Input
                id="plan-slug"
                name="slug"
                placeholder="growth"
                defaultValue={plan?.slug}
                required
              />
              {state?.fieldErrors?.slug && (
                <p className="text-destructive text-xs">{state.fieldErrors.slug[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="plan-price-monthly">Price / month</Label>
              <Input
                id="plan-price-monthly"
                name="priceMonthly"
                type="number"
                step="0.01"
                min="0"
                defaultValue={plan?.priceMonthly}
                required
              />
              {state?.fieldErrors?.priceMonthly && (
                <p className="text-destructive text-xs">{state.fieldErrors.priceMonthly[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plan-price-yearly">Price / year</Label>
              <Input
                id="plan-price-yearly"
                name="priceYearly"
                type="number"
                step="0.01"
                min="0"
                defaultValue={plan?.priceYearly}
                required
              />
              {state?.fieldErrors?.priceYearly && (
                <p className="text-destructive text-xs">{state.fieldErrors.priceYearly[0]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="plan-max-users">Max users</Label>
              <Input
                id="plan-max-users"
                name="maxUsers"
                type="number"
                min="1"
                placeholder="Unlimited"
                defaultValue={plan?.maxUsers ?? undefined}
              />
              {state?.fieldErrors?.maxUsers && (
                <p className="text-destructive text-xs">{state.fieldErrors.maxUsers[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="plan-max-properties">Max properties</Label>
              <Input
                id="plan-max-properties"
                name="maxProperties"
                type="number"
                min="1"
                placeholder="Unlimited"
                defaultValue={plan?.maxProperties ?? undefined}
              />
              {state?.fieldErrors?.maxProperties && (
                <p className="text-destructive text-xs">{state.fieldErrors.maxProperties[0]}</p>
              )}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="plan-features">Features (comma-separated)</Label>
            <Textarea
              id="plan-features"
              name="features"
              placeholder="Multi-property, Priority support, Custom reports"
              defaultValue={plan?.features.join(', ')}
            />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id="plan-active" name="isActive" defaultChecked={plan?.isActive ?? true} />
            <Label htmlFor="plan-active" className="font-normal">
              Active (visible for new subscriptions)
            </Label>
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : plan ? 'Save changes' : 'Add plan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
