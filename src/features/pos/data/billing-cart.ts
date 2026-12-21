/**
 * Pure cart / bill-building logic for the offline billing screen. Runs in
 * the browser with no network; unit-tested in billing-cart.test.ts.
 */
import type { BillSyncInput } from '../schemas/bill.schema';
import type { SnapshotItem } from './billing-snapshot';
import { normalizePayments } from './billing-split';
import {
  computeBill,
  financialYearLabel,
  formatBillNumber,
  unitPriceFor,
  type BillDiscount,
  type BillTotals,
} from './bill-math';

export interface CartAddon {
  id: string;
  name: string;
  price: number;
}

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  addons: CartAddon[];
  quantity: number;
  unitPrice: number;
  gstRatePercent: number;
}

/** Same item + variant + add-on set ⇒ same line (quantities merge). */
export function lineKey(menuItemId: string, variantId: string | null, addonIds: string[]): string {
  return [menuItemId, variantId ?? '-', [...addonIds].sort().join(',')].join('|');
}

export function needsOptions(item: SnapshotItem): boolean {
  return item.variants.length > 0 || item.addonGroups.length > 0;
}

/**
 * Validates a variant/add-on choice against the item's groups. Returns an
 * error message or null.
 */
export function validateSelection(
  item: SnapshotItem,
  variantId: string | null,
  addonIds: string[],
): string | null {
  if (item.variants.length > 0 && !item.variants.some((v) => v.id === variantId)) {
    return 'Choose a variant.';
  }
  for (const group of item.addonGroups) {
    const chosen = group.addons.filter((a) => addonIds.includes(a.id)).length;
    if (chosen < group.minSelect) {
      return `Choose at least ${group.minSelect} from ${group.name}.`;
    }
    if (group.maxSelect > 0 && chosen > group.maxSelect) {
      return `Choose at most ${group.maxSelect} from ${group.name}.`;
    }
  }
  return null;
}

export function buildLine(
  item: SnapshotItem,
  variantId: string | null,
  addonIds: string[],
  quantity = 1,
): CartLine {
  const variant = item.variants.find((v) => v.id === variantId) ?? null;
  const addons = item.addonGroups
    .flatMap((g) => g.addons)
    .filter((a) => addonIds.includes(a.id))
    .map((a) => ({ id: a.id, name: a.name, price: a.price }));
  return {
    key: lineKey(
      item.id,
      variant?.id ?? null,
      addons.map((a) => a.id),
    ),
    menuItemId: item.id,
    name: item.name,
    variantId: variant?.id ?? null,
    variantName: variant?.name ?? null,
    addons,
    quantity,
    unitPrice: unitPriceFor(variant?.price ?? item.price, addons),
    gstRatePercent: item.gstRatePercent,
  };
}

export function addLine(cart: CartLine[], line: CartLine): CartLine[] {
  const existing = cart.find((l) => l.key === line.key);
  if (existing) {
    return cart.map((l) =>
      l.key === line.key ? { ...l, quantity: Math.min(999, l.quantity + line.quantity) } : l,
    );
  }
  return [...cart, line];
}

export function setQuantity(cart: CartLine[], key: string, quantity: number): CartLine[] {
  if (quantity <= 0) return cart.filter((l) => l.key !== key);
  return cart.map((l) => (l.key === key ? { ...l, quantity: Math.min(999, quantity) } : l));
}

export function cartTotals(cart: CartLine[], discount: BillDiscount | null): BillTotals {
  return computeBill(cart, discount);
}

/**
 * Search the counter uses: an exact short code first, then short-code
 * prefixes, then name matches. Case-insensitive.
 */
export function searchItems(items: SnapshotItem[], query: string, limit = 12): SnapshotItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.slice(0, limit);
  const exact = items.filter((i) => i.shortCode?.toLowerCase() === q);
  const prefix = items.filter(
    (i) => i.shortCode?.toLowerCase().startsWith(q) && !exact.includes(i),
  );
  const named = items.filter(
    (i) => i.name.toLowerCase().includes(q) && !exact.includes(i) && !prefix.includes(i),
  );
  return [...exact, ...prefix, ...named].slice(0, limit);
}

// ---------------------------------------------------------------------------
// Bill numbering on the device
// ---------------------------------------------------------------------------

export interface StoredSequence {
  fyLabel: string;
  seq: number;
}

/**
 * Next sequence for this device: continues the local counter within the
 * financial year, never below the highest number the server has seen
 * (covers a device whose storage was cleared), and restarts at 1 in a new
 * financial year.
 */
export function allocateSequence(
  stored: StoredSequence | null,
  fyLabel: string,
  serverLast: StoredSequence | null,
): StoredSequence {
  const local = stored?.fyLabel === fyLabel ? stored.seq : 0;
  const server = serverLast?.fyLabel === fyLabel ? serverLast.seq : 0;
  return { fyLabel, seq: Math.max(local, server) + 1 };
}

export interface BillDraft {
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  tableLabel?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  notes?: string | null;
  discount: BillDiscount | null;
  paymentMethod: 'CASH' | 'CARD' | 'UPI' | 'OTHER';
  /** Split payment: when given, replaces the single paymentMethod (must sum to the total). */
  payments?: { method: 'CASH' | 'CARD' | 'UPI' | 'OTHER'; amount: number }[];
}

/** Turns the cart into the exact payload that is printed, stored locally and synced. */
export function buildBillPayload(params: {
  clientId: string;
  device: { id: string; code: string };
  sequence: StoredSequence;
  billedAt: Date;
  cart: CartLine[];
  draft: BillDraft;
}): { payload: BillSyncInput; totals: BillTotals } {
  const { cart, draft } = params;
  const totals = cartTotals(cart, draft.discount);
  const payload: BillSyncInput = {
    clientId: params.clientId,
    deviceId: params.device.id,
    billNumber: formatBillNumber(params.device.code, params.sequence.fyLabel, params.sequence.seq),
    billedAt: params.billedAt.toISOString(),
    type: draft.type,
    tableLabel: draft.type === 'DINE_IN' ? draft.tableLabel || null : null,
    customerName: draft.customerName || null,
    customerPhone: draft.customerPhone || null,
    deliveryAddress: draft.type === 'DELIVERY' ? draft.deliveryAddress || null : null,
    notes: draft.notes || null,
    discount: draft.discount && draft.discount.value > 0 ? draft.discount : null,
    lines: cart.map((l) => ({
      menuItemId: l.menuItemId,
      variantId: l.variantId,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      gstRatePercent: l.gstRatePercent,
      name: l.name,
      variantName: l.variantName,
      addons: l.addons.map((a) => ({ name: a.name, price: a.price })),
      notes: null,
    })),
    payments: draft.payments?.length
      ? normalizePayments(draft.payments)
      : totals.total > 0
        ? [{ method: draft.paymentMethod, amount: totals.total }]
        : [],
    totals: {
      total: totals.total,
      taxAmount: totals.taxAmount,
      discountAmount: totals.discountAmount,
      roundOff: totals.roundOff,
    },
  };
  return { payload, totals };
}

export { financialYearLabel };
