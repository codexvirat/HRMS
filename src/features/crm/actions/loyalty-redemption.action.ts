'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { computeOrderTotals } from '@/features/pos/data/orders';

import { computeLoyaltyRedemptionDiscount } from '../data/loyalty-redemption-math';
import type { ActionResult } from './action-result';

export interface RedeemLoyaltyPointsResult extends ActionResult {
  discountAmount?: number;
}

/**
 * Converts points from the order's customer into a POS discount — same
 * "single discount slot" rule as redeemCoupon (coupon.action.ts): this sets
 * PosOrder.discountAmount directly rather than stacking with a coupon or
 * manual adjustment. posOrderId is unique on LoyaltyRedemption so points
 * can't be redeemed twice against the same order.
 */
export async function redeemLoyaltyPoints(
  orderId: string,
  _prev: RedeemLoyaltyPointsResult | null,
  formData: FormData,
): Promise<RedeemLoyaltyPointsResult> {
  const organizationId = await requireActiveOrganizationId();

  const points = Number(formData.get('points'));
  if (!Number.isInteger(points) || points <= 0) {
    return { success: false, error: 'Enter a positive whole number of points.' };
  }

  const order = await prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: { items: true, payments: true },
  });
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }
  if (!order.customerPhone) {
    return { success: false, error: 'This order has no customer phone number on file.' };
  }

  const existingRedemption = await prisma.loyaltyRedemption.findUnique({
    where: { posOrderId: orderId },
  });
  if (existingRedemption) {
    return { success: false, error: 'Points have already been redeemed on this order.' };
  }

  const customer = await prisma.customer.findFirst({
    where: { organizationId, phone: order.customerPhone },
  });
  if (!customer) {
    return { success: false, error: 'No customer record found for this phone number.' };
  }
  if (points > customer.loyaltyPoints) {
    return { success: false, error: `Only ${customer.loyaltyPoints} points available.` };
  }

  const totals = computeOrderTotals(order);
  const discountAmount = computeLoyaltyRedemptionDiscount(points, totals.subtotal);
  if (discountAmount <= 0) {
    return { success: false, error: 'Order subtotal is too low to redeem points against.' };
  }

  await prisma.$transaction([
    prisma.loyaltyRedemption.create({
      data: {
        organizationId,
        customerId: customer.id,
        posOrderId: orderId,
        pointsRedeemed: points,
        amountDiscounted: discountAmount,
      },
    }),
    prisma.customer.update({
      where: { id: customer.id },
      data: { loyaltyPoints: { decrement: points } },
    }),
    prisma.posOrder.update({ where: { id: orderId }, data: { discountAmount } }),
  ]);

  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/crm/customers');
  return { success: true, discountAmount };
}
