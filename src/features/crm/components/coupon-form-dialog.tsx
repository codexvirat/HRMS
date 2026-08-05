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

import { createCoupon } from '../actions/coupon.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function CouponFormDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createCoupon, initialState);
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>('PERCENT');

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
      setDiscountType('PERCENT');
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Add coupon</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add coupon</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="coupon-code">Code</Label>
            <Input id="coupon-code" name="code" placeholder="WELCOME10" required />
            {state?.fieldErrors?.code && (
              <p className="text-destructive text-xs">{state.fieldErrors.code[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="coupon-type">Discount type</Label>
              <Select
                name="discountType"
                value={discountType}
                onValueChange={(v) => setDiscountType((v as 'PERCENT' | 'FIXED') ?? 'PERCENT')}
              >
                <SelectTrigger id="coupon-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENT">Percent</SelectItem>
                  <SelectItem value="FIXED">Fixed amount</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="coupon-value">
                {discountType === 'PERCENT' ? 'Discount %' : 'Discount amount'}
              </Label>
              <Input
                id="coupon-value"
                name="discountValue"
                type="number"
                step="0.01"
                min="0"
                max={discountType === 'PERCENT' ? 100 : undefined}
                required
              />
              {state?.fieldErrors?.discountValue && (
                <p className="text-destructive text-xs">{state.fieldErrors.discountValue[0]}</p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="coupon-max-uses">Max uses (optional)</Label>
              <Input id="coupon-max-uses" name="maxUses" type="number" min="1" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="coupon-from">Valid from</Label>
              <Input id="coupon-from" name="validFrom" type="date" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="coupon-to">Valid to</Label>
              <Input id="coupon-to" name="validTo" type="date" />
              {state?.fieldErrors?.validTo && (
                <p className="text-destructive text-xs">{state.fieldErrors.validTo[0]}</p>
              )}
            </div>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Add coupon'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
