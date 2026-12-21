import { prisma } from '@/core/infrastructure/db/prisma';
import { upsertCustomerFromContact } from '@/features/crm/actions/customer-sync.action';
import { computePosLoyaltyPoints } from '@/features/crm/data/loyalty-points';
import { postJournalEntry } from '@/features/finance/actions/journal.action';

import type { CancelBillInput, ShiftCloseInput } from '../schemas/bill.schema';
import { canCancelBills } from './bill-permissions';
import { computeOrderTotals } from './order-totals';

export type CancelBillResult =
  | { ok: true; orderId: string; duplicate: boolean }
  | { ok: false; code: 'NOT_FOUND' | 'FORBIDDEN' | 'INVALID'; error: string };

/**
 * Cancels a synced bill (identified by the device's clientId). The bill is
 * kept — GST invoices are never deleted — as CANCELLED with the reason,
 * and its effects are reversed: stock consumed by recipes goes back in,
 * the sale's journal entry gets a mirror-image entry dated the
 * cancellation, and the CRM spend/points are taken back. Idempotent.
 * Refused for bills issued before the counter's last day-end close.
 */
export async function cancelBill(
  organizationId: string,
  clientId: string,
  input: CancelBillInput,
  actor: { name: string; role: string },
): Promise<CancelBillResult> {
  if (!canCancelBills(actor.role)) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      error: 'Only owners, admins and managers can cancel bills.',
    };
  }
  const order = await prisma.posOrder.findFirst({
    where: { organizationId, clientId },
    include: { items: true, payments: true },
  });
  if (!order) return { ok: false, code: 'NOT_FOUND', error: 'Bill not found (not synced yet?).' };
  if (order.status === 'CANCELLED') return { ok: true, orderId: order.id, duplicate: true };

  const billedAt = order.billedAt ?? order.closedAt ?? order.createdAt;
  if (order.deviceId) {
    const closed = await prisma.posShiftClose.findFirst({
      where: { organizationId, deviceId: order.deviceId, closedAt: { gte: billedAt } },
      select: { id: true },
    });
    if (closed) {
      return {
        ok: false,
        code: 'INVALID',
        error: `Bill ${order.billNumber} is in a closed day-end and can't be cancelled.`,
      };
    }
  }

  const cancelledAt = new Date(input.cancelledAt);
  const { count } = await prisma.posOrder.updateMany({
    where: { id: order.id, status: 'PAID' },
    data: {
      status: 'CANCELLED',
      cancelledAt,
      cancelReason: input.reason,
      cancelledBy: actor.name,
    },
  });
  if (count === 0) {
    return { ok: false, code: 'INVALID', error: 'Only paid bills can be cancelled.' };
  }

  await reverseStock(organizationId, order.id);
  await reverseJournal(organizationId, order.id, cancelledAt, order.billNumber);
  if (order.customerPhone) {
    const total = computeOrderTotals(order).total;
    await upsertCustomerFromContact(organizationId, {
      phone: order.customerPhone,
      name: order.customerName,
      spendDelta: -total,
      pointsDelta: -computePosLoyaltyPoints(total),
    });
  }
  return { ok: true, orderId: order.id, duplicate: false };
}

/** Puts back every ingredient the sale consumed (best-effort, idempotent). */
async function reverseStock(organizationId: string, orderId: string) {
  try {
    const already = await prisma.stockLedgerEntry.findFirst({
      where: { organizationId, refType: 'POS_ORDER_CANCEL', refId: orderId },
      select: { id: true },
    });
    if (already) return;
    const consumed = await prisma.stockLedgerEntry.findMany({
      where: { organizationId, refType: 'POS_ORDER', refId: orderId, type: 'OUT' },
    });
    if (consumed.length === 0) return;
    await prisma.$transaction(async (tx) => {
      for (const entry of consumed) {
        const level = await tx.stockLevel.update({
          where: { itemId_warehouseId: { itemId: entry.itemId, warehouseId: entry.warehouseId } },
          data: { quantity: { increment: entry.quantity } },
        });
        await tx.stockLedgerEntry.create({
          data: {
            organizationId,
            itemId: entry.itemId,
            warehouseId: entry.warehouseId,
            type: 'IN',
            quantity: entry.quantity,
            refType: 'POS_ORDER_CANCEL',
            refId: orderId,
            balanceAfter: level.quantity,
          },
        });
      }
    });
  } catch (error) {
    console.error('reverseStock failed for order', orderId, error);
  }
}

/** Mirror-image of the sale's journal entry (best-effort, idempotent). */
async function reverseJournal(
  organizationId: string,
  orderId: string,
  cancelledAt: Date,
  billNumber: string | null,
) {
  try {
    const already = await prisma.journalEntry.findFirst({
      where: { organizationId, sourceType: 'POS_CANCEL', sourceId: orderId },
      select: { id: true },
    });
    if (already) return;
    const sale = await prisma.journalEntry.findFirst({
      where: { organizationId, sourceType: 'POS_PAYMENT', sourceId: orderId },
      include: { lines: true },
    });
    if (!sale) return;
    await postJournalEntry({
      organizationId,
      entryDate: cancelledAt,
      description: `POS bill ${billNumber ?? orderId} cancelled`,
      sourceType: 'POS_CANCEL',
      sourceId: orderId,
      lines: sale.lines.map((line) => ({
        accountId: line.accountId,
        debit: Number(line.credit),
        credit: Number(line.debit),
      })),
    });
  } catch (error) {
    console.error('reverseJournal failed for order', orderId, error);
  }
}

export type ShiftCloseResult =
  { ok: true; id: string; duplicate: boolean } | { ok: false; code: 'INVALID'; error: string };

/** Stores a counter's day-end close as the cashier saw it. Idempotent on clientId. */
export async function recordShiftClose(
  organizationId: string,
  input: ShiftCloseInput,
  actor: { name: string },
): Promise<ShiftCloseResult> {
  const existing = await prisma.posShiftClose.findFirst({
    where: { organizationId, clientId: input.clientId },
    select: { id: true },
  });
  if (existing) return { ok: true, id: existing.id, duplicate: true };
  const device = await prisma.posBillingDevice.findFirst({
    where: { id: input.deviceId, organizationId },
    select: { id: true },
  });
  if (!device) return { ok: false, code: 'INVALID', error: 'Unknown billing device.' };
  if (new Date(input.closedAt) < new Date(input.openedAt)) {
    return { ok: false, code: 'INVALID', error: 'Close time is before open time.' };
  }
  try {
    const created = await prisma.posShiftClose.create({
      data: {
        organizationId,
        deviceId: device.id,
        clientId: input.clientId,
        openedAt: new Date(input.openedAt),
        closedAt: new Date(input.closedAt),
        openingCash: input.openingCash,
        countedCash: input.countedCash,
        expectedCash: input.expectedCash,
        variance: input.variance,
        billCount: input.billCount,
        cancelledCount: input.cancelledCount,
        grossSales: input.grossSales,
        discountTotal: input.discountTotal,
        taxTotal: input.taxTotal,
        paymentsByMethod: input.paymentsByMethod,
        firstBillNumber: input.firstBillNumber,
        lastBillNumber: input.lastBillNumber,
        note: input.note || null,
        closedBy: actor.name,
      },
      select: { id: true },
    });
    return { ok: true, id: created.id, duplicate: false };
  } catch {
    const same = await prisma.posShiftClose.findFirst({
      where: { organizationId, clientId: input.clientId },
      select: { id: true },
    });
    if (same) return { ok: true, id: same.id, duplicate: true };
    throw new Error('Could not record the shift close.');
  }
}
