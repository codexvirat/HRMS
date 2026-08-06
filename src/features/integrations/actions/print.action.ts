'use server';

import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getOrderById } from '@/features/pos/data/orders';
import { computeOrderTotals } from '@/features/pos/data/order-totals';

import { getPrinterDeviceById } from '../data/printer-devices';
import { buildKotEscPos, buildReceiptEscPos, sendToPrinter, type EscPosOrderInput } from './escpos';
import type { ActionResult } from './action-result';

function toEscPosOrderInput(
  order: NonNullable<Awaited<ReturnType<typeof getOrderById>>>,
): EscPosOrderInput {
  const totals = computeOrderTotals(order);
  return {
    orderId: order.id,
    orderType: order.type,
    tableNames: order.tables.map((t) => t.table.name).join(', ') || undefined,
    customerName: order.customerName,
    items: order.items.map((item) => ({
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      name: item.menuItem.name,
      notes: item.notes,
    })),
    subtotal: totals.subtotal,
    discountAmount: totals.discountAmount,
    tipAmount: totals.tipAmount,
    taxAmount: totals.taxAmount,
    total: totals.total,
  };
}

/**
 * Prints a POS order's customer receipt or kitchen ticket to a configured
 * PrinterDevice. Builds the exact same underlying order/order-item data POS
 * already renders on the order detail screen (getOrderById +
 * computeOrderTotals — no separate bill structure invented for print), then
 * opens a raw TCP socket to the printer. Cannot be verified against
 * physical hardware in this environment — see sendToPrinter()'s doc
 * comment — but every failure (bad printer id, unreachable device) is
 * reported back as a normal ActionResult rather than throwing.
 */
export async function printOrderDocument(
  orderId: string,
  printerDeviceId: string,
  kind: 'RECEIPT' | 'KOT',
): Promise<ActionResult> {
  const organizationId = await requireActiveOrganizationId();

  const [order, printer] = await Promise.all([
    getOrderById(organizationId, orderId),
    getPrinterDeviceById(organizationId, printerDeviceId),
  ]);

  if (!order) {
    return { success: false, error: 'Order not found.' };
  }
  if (!printer) {
    return { success: false, error: 'Printer not found.' };
  }
  if (!printer.isActive) {
    return { success: false, error: `Printer "${printer.name}" is disabled.` };
  }

  const input = toEscPosOrderInput(order);
  const buffer = kind === 'RECEIPT' ? buildReceiptEscPos(input) : buildKotEscPos(input);

  const result = await sendToPrinter(buffer, { ipAddress: printer.ipAddress, port: printer.port });
  if (!result.success) {
    return {
      success: false,
      error: `Could not reach printer "${printer.name}" at ${printer.ipAddress}:${printer.port} — ${result.error}`,
    };
  }

  return { success: true };
}
