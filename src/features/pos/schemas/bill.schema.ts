import { z } from 'zod';

const money = z.number().finite().min(0).max(10_000_000);

export const billLineSchema = z.object({
  menuItemId: z.string().min(1),
  variantId: z.string().min(1).nullable().optional(),
  quantity: z.number().int().min(1).max(999),
  /** Per-unit price incl. variant + add-ons, as printed on the bill. */
  unitPrice: money,
  gstRatePercent: z.number().min(0).max(28),
  // Snapshots, as printed:
  name: z.string().trim().min(1).max(150),
  variantName: z.string().trim().max(100).nullable().optional(),
  addons: z
    .array(z.object({ name: z.string().trim().min(1).max(100), price: money }))
    .max(30)
    .default([]),
  notes: z.string().trim().max(200).nullable().optional(),
});

export const billPaymentSchema = z.object({
  method: z.enum(['CASH', 'CARD', 'UPI', 'OTHER']),
  amount: z.number().finite().positive().max(10_000_000),
});

export const billDiscountSchema = z
  .object({
    type: z.enum(['AMOUNT', 'PERCENT']),
    value: z.number().finite().min(0).max(10_000_000),
  })
  .nullable()
  .optional();

/**
 * A bill issued on a billing device (possibly offline) and synced later.
 * `clientId` (device-generated UUID) makes the sync idempotent; `totals`
 * is what the device printed — the server recomputes from the lines and
 * rejects a mismatch rather than store a bill that disagrees with itself.
 */
export const billSyncSchema = z.object({
  clientId: z.string().uuid(),
  deviceId: z.string().min(1),
  billNumber: z.string().min(1).max(16),
  billedAt: z.string().datetime({ offset: true }),
  type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']),
  tableLabel: z.string().trim().max(50).nullable().optional(),
  customerName: z.string().trim().max(150).nullable().optional(),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{6,20}$/, 'Invalid phone')
    .nullable()
    .optional()
    .or(z.literal('')),
  deliveryAddress: z.string().trim().max(500).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  discount: billDiscountSchema,
  lines: z.array(billLineSchema).min(1).max(200),
  payments: z.array(billPaymentSchema).min(1).max(10),
  totals: z.object({
    total: money,
    taxAmount: money,
    discountAmount: money,
    roundOff: z.number().finite().min(-1).max(1),
  }),
});

export type BillSyncInput = z.infer<typeof billSyncSchema>;
export type BillLineSyncInput = z.infer<typeof billLineSchema>;

export const registerDeviceSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
});

export const cancelBillSchema = z.object({
  reason: z.string().trim().min(3, 'Give a reason (at least 3 characters)').max(200),
  cancelledAt: z.string().datetime({ offset: true }),
});

export type CancelBillInput = z.infer<typeof cancelBillSchema>;

const amount = z.number().finite().min(-10_000_000).max(10_000_000);

/** A counter's day-end close, computed on the device (see summarizeShift). */
export const shiftCloseSchema = z.object({
  clientId: z.string().uuid(),
  deviceId: z.string().min(1),
  openedAt: z.string().datetime({ offset: true }),
  closedAt: z.string().datetime({ offset: true }),
  openingCash: money,
  countedCash: money,
  expectedCash: amount,
  variance: amount,
  billCount: z.number().int().min(0).max(100_000),
  cancelledCount: z.number().int().min(0).max(100_000),
  grossSales: money,
  discountTotal: money,
  taxTotal: money,
  paymentsByMethod: z.partialRecord(z.enum(['CASH', 'CARD', 'UPI', 'OTHER']), money),
  firstBillNumber: z.string().max(16).nullable(),
  lastBillNumber: z.string().max(16).nullable(),
  note: z.string().trim().max(500).nullable().optional(),
});

export type ShiftCloseInput = z.infer<typeof shiftCloseSchema>;
