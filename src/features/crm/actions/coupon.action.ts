'use server';

import { revalidatePath } from 'next/cache';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { prisma } from '@/core/infrastructure/db/prisma';
import { computeOrderTotals } from '@/features/pos/data/orders';

import { computeCouponDiscount } from '../data/coupon-math';
import { couponSchema } from '../schemas/coupon.schema';
import type { ActionResult } from './action-result';

export async function createCoupon(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const parsed = couponSchema.safeParse({
    code: formData.get('code'),
    discountType: formData.get('discountType'),
    discountValue: formData.get('discountValue'),
    maxUses: formData.get('maxUses') || undefined,
    validFrom: formData.get('validFrom') || undefined,
    validTo: formData.get('validTo') || undefined,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: 'Please fix the errors below.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.coupon.findFirst({
    where: { organizationId, code: parsed.data.code },
  });
  if (existing) {
    return { success: false, error: 'A coupon with this code already exists.' };
  }

  await prisma.coupon.create({
    data: {
      organizationId,
      code: parsed.data.code,
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
      maxUses: parsed.data.maxUses ?? null,
      validFrom: parsed.data.validFrom ? new Date(parsed.data.validFrom) : null,
      validTo: parsed.data.validTo ? new Date(parsed.data.validTo) : null,
      isActive: parsed.data.isActive,
    },
  });
  revalidatePath('/crm/coupons');
  return { success: true };
}

export async function setCouponActive(couponId: string, isActive: boolean): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const coupon = await prisma.coupon.findFirst({ where: { id: couponId, organizationId } });
  if (!coupon) {
    return { success: false, error: 'Coupon not found.' };
  }

  await prisma.coupon.update({ where: { id: couponId }, data: { isActive } });
  revalidatePath('/crm/coupons');
  return { success: true };
}

export async function deleteCoupon(couponId: string): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const coupon = await prisma.coupon.findFirst({ where: { id: couponId, organizationId } });
  if (!coupon) {
    return { success: false, error: 'Coupon not found.' };
  }

  const inUse = await prisma.couponRedemption.count({ where: { couponId } });
  if (inUse > 0) {
    return {
      success: false,
      error: 'This coupon has redemptions on record and cannot be deleted.',
    };
  }

  await prisma.coupon.delete({ where: { id: couponId } });
  revalidatePath('/crm/coupons');
  return { success: true };
}

export interface RedeemCouponResult extends ActionResult {
  discountAmount?: number;
}

/**
 * Applies a coupon code to an OPEN POS order. Deliberately sets
 * PosOrder.discountAmount to the freshly computed discount rather than
 * adding to whatever manual value was already there (the existing
 * "Adjustments" panel in checkout-panel.tsx lets staff hand-edit
 * discountAmount directly) — a coupon is meant to be *the* discount for the
 * order, not stacked silently on top of a manual entry, and this keeps
 * "what discount is applied" a single, visible number instead of two
 * overlapping mechanisms. Re-running this with a different coupon (or the
 * same one, which the unique posOrderId constraint below blocks) always
 * reflects the latest code entered.
 */
export async function redeemCoupon(
  orderId: string,
  _prev: RedeemCouponResult | null,
  formData: FormData,
): Promise<RedeemCouponResult> {
  const organizationId = await requireActiveOrganizationId();

  const normalizedCode = String(formData.get('code') ?? '')
    .trim()
    .toUpperCase();
  if (!normalizedCode) {
    return { success: false, error: 'Enter a coupon code.' };
  }

  const order = await prisma.posOrder.findFirst({
    where: { id: orderId, organizationId },
    include: { items: true, payments: true },
  });
  if (!order || order.status !== 'OPEN') {
    return { success: false, error: 'Order not found or already closed.' };
  }

  const existingRedemption = await prisma.couponRedemption.findUnique({
    where: { posOrderId: orderId },
  });
  if (existingRedemption) {
    return { success: false, error: 'A coupon has already been redeemed on this order.' };
  }

  const coupon = await prisma.coupon.findFirst({ where: { organizationId, code: normalizedCode } });
  if (!coupon) {
    return { success: false, error: 'Coupon not found.' };
  }
  if (!coupon.isActive) {
    return { success: false, error: 'This coupon is not active.' };
  }
  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) {
    return { success: false, error: 'This coupon is not valid yet.' };
  }
  if (coupon.validTo && now > coupon.validTo) {
    return { success: false, error: 'This coupon has expired.' };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { success: false, error: 'This coupon has reached its usage limit.' };
  }

  const totals = computeOrderTotals(order);
  const discountAmount = computeCouponDiscount(
    { discountType: coupon.discountType, discountValue: Number(coupon.discountValue) },
    totals.subtotal,
  );

  const customer = order.customerPhone
    ? await prisma.customer.findFirst({
        where: { organizationId, phone: order.customerPhone },
        select: { id: true },
      })
    : null;

  await prisma.$transaction([
    prisma.couponRedemption.create({
      data: {
        organizationId,
        couponId: coupon.id,
        customerId: customer?.id ?? null,
        posOrderId: orderId,
        amountDiscounted: discountAmount,
      },
    }),
    prisma.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } }),
    prisma.posOrder.update({ where: { id: orderId }, data: { discountAmount } }),
  ]);

  revalidatePath(`/pos/orders/${orderId}`);
  revalidatePath('/crm/coupons');
  return { success: true, discountAmount };
}
