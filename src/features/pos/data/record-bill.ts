import { prisma } from '@/core/infrastructure/db/prisma';
import { Prisma } from '@/generated/prisma/client';
import { upsertCustomerFromContact } from '@/features/crm/actions/customer-sync.action';
import { computePosLoyaltyPoints } from '@/features/crm/data/loyalty-points';
import { postPosSaleJournalEntry } from '@/features/finance/actions/pos-sale.action';
import { consumeForOrder } from '@/features/inventory/actions/consumption.action';

import type { BillSyncInput } from '../schemas/bill.schema';
import { computeBill, parseBillNumber, round2 } from './bill-math';

export type RecordBillResult =
  | { ok: true; orderId: string; duplicate: boolean }
  | { ok: false; code: 'INVALID' | 'CONFLICT'; error: string };

const TOLERANCE = 0.011;

function differs(a: number, b: number) {
  return Math.abs(a - b) > TOLERANCE;
}

/**
 * Records a bill issued on a billing device — the single path for online
 * and offline bills (the device always saves locally first, then syncs).
 *
 * - Idempotent on clientId: a re-sent bill returns the existing order.
 * - The bill number must be in the device's own series.
 * - Totals are recomputed with the same bill-math the device used; a
 *   mismatch means a corrupted/tampered payload and is rejected.
 * - Prices are taken as printed (the device may have billed from an older
 *   cached menu while offline — the customer was charged that price).
 * - The sale is complete on arrival: PAID, items SERVED (a late-synced
 *   offline bill must not show up on the kitchen screen), then stock
 *   consumption, the journal entry (dated billedAt) and CRM, best-effort.
 */
export async function recordBill(
  organizationId: string,
  input: BillSyncInput,
): Promise<RecordBillResult> {
  const existing = await prisma.posOrder.findFirst({
    where: { organizationId, clientId: input.clientId },
    select: { id: true },
  });
  if (existing) return { ok: true, orderId: existing.id, duplicate: true };

  const device = await prisma.posBillingDevice.findFirst({
    where: { id: input.deviceId, organizationId },
  });
  if (!device) return { ok: false, code: 'INVALID', error: 'Unknown billing device.' };
  const parsedNumber = parseBillNumber(input.billNumber);
  if (!parsedNumber || parsedNumber.deviceCode !== device.code) {
    return {
      ok: false,
      code: 'INVALID',
      error: `Bill number ${input.billNumber} is not in device ${device.code}'s series.`,
    };
  }

  const menuItemIds = [...new Set(input.lines.map((l) => l.menuItemId))];
  const found = await prisma.posMenuItem.count({
    where: { organizationId, id: { in: menuItemIds } },
  });
  if (found !== menuItemIds.length) {
    return { ok: false, code: 'INVALID', error: 'Bill contains items that no longer exist.' };
  }

  const bill = computeBill(
    input.lines.map((l) => ({
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      gstRatePercent: l.gstRatePercent,
    })),
    input.discount ?? null,
  );
  if (
    differs(bill.total, input.totals.total) ||
    differs(bill.taxAmount, input.totals.taxAmount) ||
    differs(bill.discountAmount, input.totals.discountAmount) ||
    differs(bill.roundOff, input.totals.roundOff)
  ) {
    return {
      ok: false,
      code: 'INVALID',
      error: `Bill totals don't add up (device ${input.totals.total}, recomputed ${bill.total}).`,
    };
  }
  const paid = round2(input.payments.reduce((s, p) => s + p.amount, 0));
  if (differs(paid, bill.total)) {
    return {
      ok: false,
      code: 'INVALID',
      error: `Payments (${paid}) don't match the bill total (${bill.total}).`,
    };
  }

  const billedAt = new Date(input.billedAt);
  const notes =
    [input.tableLabel ? `Table: ${input.tableLabel}` : null, input.notes || null]
      .filter(Boolean)
      .join(' · ') || null;

  let orderId: string;
  try {
    const order = await prisma.posOrder.create({
      data: {
        organizationId,
        type: input.type,
        status: 'PAID',
        customerName: input.customerName || null,
        customerPhone: input.customerPhone || null,
        deliveryAddress: input.deliveryAddress || null,
        notes,
        discountAmount: bill.discountAmount,
        taxAmount: bill.taxAmount,
        roundOff: bill.roundOff,
        billNumber: input.billNumber,
        clientId: input.clientId,
        deviceId: device.id,
        billedAt,
        closedAt: billedAt,
        items: {
          create: input.lines.map((line, i) => ({
            menuItemId: line.menuItemId,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            variantName: line.variantName || null,
            addons: line.addons.length > 0 ? line.addons : Prisma.DbNull,
            gstRatePercent: line.gstRatePercent,
            taxAmount: bill.lines[i].tax,
            notes: line.notes || null,
            status: 'SERVED',
          })),
        },
        payments: {
          create: input.payments.map((p) => ({
            organizationId,
            method: p.method,
            amount: p.amount,
          })),
        },
      },
      select: { id: true },
    });
    orderId = order.id;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // Lost a race with a concurrent sync of the same bill, or the number
      // was already used by a different bill.
      const same = await prisma.posOrder.findFirst({
        where: { organizationId, clientId: input.clientId },
        select: { id: true },
      });
      if (same) return { ok: true, orderId: same.id, duplicate: true };
      return {
        ok: false,
        code: 'CONFLICT',
        error: `Bill number ${input.billNumber} was already used by another bill.`,
      };
    }
    throw error;
  }

  await prisma.posBillingDevice
    .update({ where: { id: device.id }, data: { lastSeenAt: new Date() } })
    .catch(() => undefined);

  // Same best-effort post-sale hooks as recordPayment() (checkout.action.ts).
  await consumeForOrder(orderId, organizationId);
  await postPosSaleJournalEntry(orderId, organizationId);
  if (input.customerPhone) {
    await upsertCustomerFromContact(organizationId, {
      phone: input.customerPhone,
      name: input.customerName ?? null,
      spendDelta: bill.total,
      pointsDelta: computePosLoyaltyPoints(bill.total),
    });
  }

  return { ok: true, orderId, duplicate: false };
}
