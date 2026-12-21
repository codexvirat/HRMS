'use client';

import { useActionState, useTransition } from 'react';
import { formatMoney } from '@/lib/money';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { redeemCoupon, type RedeemCouponResult } from '@/features/crm/actions/coupon.action';
import {
  redeemLoyaltyPoints,
  type RedeemLoyaltyPointsResult,
} from '@/features/crm/actions/loyalty-redemption.action';

import { cancelOrder } from '../actions/order.action';
import { applyCheckoutAdjustments, recordPayment } from '../actions/checkout.action';
import type { ActionResult } from '../actions/action-result';
import type { OrderTotals } from '../data/orders';

const initialState: ActionResult | null = null;
const couponInitialState: RedeemCouponResult | null = null;
const loyaltyInitialState: RedeemLoyaltyPointsResult | null = null;

export function CheckoutPanel({
  orderId,
  totals,
  discountAmount,
  tipAmount,
  taxAmount,
  customerLoyaltyPoints,
}: {
  orderId: string;
  totals: OrderTotals;
  discountAmount: number;
  tipAmount: number;
  taxAmount: number;
  customerLoyaltyPoints: number | null;
}) {
  const couponAction = redeemCoupon.bind(null, orderId);
  const [couponState, couponFormAction, couponPending] = useActionState(
    couponAction,
    couponInitialState,
  );

  const loyaltyAction = redeemLoyaltyPoints.bind(null, orderId);
  const [loyaltyState, loyaltyFormAction, loyaltyPending] = useActionState(
    loyaltyAction,
    loyaltyInitialState,
  );

  const adjustAction = applyCheckoutAdjustments.bind(null, orderId);
  const [adjustState, adjustFormAction, adjustPending] = useActionState(adjustAction, initialState);

  const paymentAction = recordPayment.bind(null, orderId);
  const [paymentState, paymentFormAction, paymentPending] = useActionState(
    paymentAction,
    initialState,
  );

  const [cancelPending, startCancelTransition] = useTransition();

  function handleCancel() {
    if (!window.confirm('Cancel this order?')) return;
    startCancelTransition(async () => {
      const result = await cancelOrder(orderId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Subtotal</span>
          <span>{formatMoney(totals.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Discount</span>
          <span>-{formatMoney(totals.discountAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tip</span>
          <span>{formatMoney(totals.tipAmount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Tax</span>
          <span>{formatMoney(totals.taxAmount)}</span>
        </div>
        <div className="flex justify-between border-t pt-2 font-medium">
          <span>Total</span>
          <span>{formatMoney(totals.total)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Paid</span>
          <span>{formatMoney(totals.paid)}</span>
        </div>
        <div className="flex justify-between font-medium">
          <span>Balance</span>
          <span>{formatMoney(totals.balance)}</span>
        </div>
      </div>

      <form action={couponFormAction} className="grid gap-2">
        <p className="text-sm font-medium">Coupon code</p>
        <div className="flex items-end gap-3">
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor="couponCode" className="sr-only">
              Coupon code
            </Label>
            <Input id="couponCode" name="code" placeholder="WELCOME10" />
          </div>
          <Button type="submit" variant="outline" disabled={couponPending}>
            {couponPending ? 'Applying...' : 'Apply'}
          </Button>
        </div>
        {/* Setting a coupon replaces whatever discount is in the Adjustments
            field below, rather than adding to it — see redeemCoupon's doc
            comment in crm/actions/coupon.action.ts for the reasoning. */}
        {couponState?.error && <p className="text-destructive text-sm">{couponState.error}</p>}
        {couponState?.success && couponState.discountAmount !== undefined && (
          <p className="text-sm text-emerald-600 dark:text-emerald-400">
            Coupon applied: -{formatMoney(couponState.discountAmount)}
          </p>
        )}
      </form>

      {customerLoyaltyPoints !== null && (
        <form action={loyaltyFormAction} className="grid gap-2">
          <p className="text-sm font-medium">
            Redeem loyalty points ({customerLoyaltyPoints} available)
          </p>
          <div className="flex items-end gap-3">
            <div className="grid flex-1 gap-1.5">
              <Label htmlFor="loyaltyPoints" className="sr-only">
                Points to redeem
              </Label>
              <Input
                id="loyaltyPoints"
                name="points"
                type="number"
                min="1"
                max={customerLoyaltyPoints}
                placeholder="e.g. 50"
              />
            </div>
            <Button
              type="submit"
              variant="outline"
              disabled={loyaltyPending || customerLoyaltyPoints <= 0}
            >
              {loyaltyPending ? 'Redeeming...' : 'Redeem'}
            </Button>
          </div>
          {loyaltyState?.error && <p className="text-destructive text-sm">{loyaltyState.error}</p>}
          {loyaltyState?.success && loyaltyState.discountAmount !== undefined && (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Points redeemed: -{formatMoney(loyaltyState.discountAmount)}
            </p>
          )}
        </form>
      )}

      <form action={adjustFormAction} className="grid gap-3">
        <p className="text-sm font-medium">Adjustments</p>
        <div className="grid grid-cols-3 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="discountAmount">Discount</Label>
            <Input
              // Remounts when the persisted value changes, so the
              // uncontrolled defaultValue doesn't go stale after a save.
              key={`discount-${discountAmount}`}
              id="discountAmount"
              name="discountAmount"
              type="number"
              step="0.01"
              min="0"
              defaultValue={discountAmount}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tipAmount">Tip</Label>
            <Input
              key={`tip-${tipAmount}`}
              id="tipAmount"
              name="tipAmount"
              type="number"
              step="0.01"
              min="0"
              defaultValue={tipAmount}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="taxAmount">Tax</Label>
            <Input
              key={`tax-${taxAmount}`}
              id="taxAmount"
              name="taxAmount"
              type="number"
              step="0.01"
              min="0"
              defaultValue={taxAmount}
            />
          </div>
        </div>
        {adjustState?.error && <p className="text-destructive text-sm">{adjustState.error}</p>}
        <Button type="submit" variant="outline" disabled={adjustPending} className="w-fit">
          {adjustPending ? 'Saving...' : 'Update totals'}
        </Button>
      </form>

      <form action={paymentFormAction} className="grid gap-3">
        <p className="text-sm font-medium">Record payment (split bill supported)</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="method">Method</Label>
            <Select name="method" defaultValue="CASH">
              <SelectTrigger id="method" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="CARD">Card</SelectItem>
                <SelectItem value="UPI">UPI</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="amount">Amount</Label>
            <Input
              // Remounts when the balance changes (e.g. after "Update
              // totals") so the uncontrolled defaultValue below reflects
              // the new balance instead of staying stuck at the stale one.
              key={totals.balance}
              id="amount"
              name="amount"
              type="number"
              step="0.01"
              min="0"
              defaultValue={totals.balance > 0 ? totals.balance.toFixed(2) : undefined}
            />
          </div>
          <Button type="submit" disabled={paymentPending || totals.balance <= 0}>
            {paymentPending ? 'Recording...' : 'Record payment'}
          </Button>
        </div>
        {paymentState?.fieldErrors?.amount && (
          <p className="text-destructive text-sm">{paymentState.fieldErrors.amount[0]}</p>
        )}
        {paymentState?.error && <p className="text-destructive text-sm">{paymentState.error}</p>}
      </form>

      <Button variant="ghost" onClick={handleCancel} disabled={cancelPending} className="w-fit">
        Cancel order
      </Button>
    </div>
  );
}
