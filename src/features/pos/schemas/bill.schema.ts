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

const orderType = z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY']);

/** A counter's running order (held table / token), pushed for other counters and the floor. */
export const runningOrderSyncSchema = z.object({
  clientId: z.string().uuid(),
  deviceId: z.string().min(1).nullable().optional(),
  label: z.string().trim().min(1).max(60),
  orderType,
  tableLabel: z.string().trim().max(50).nullable().optional(),
  status: z.enum(['OPEN', 'SETTLED', 'DISCARDED']),
  clientUpdatedAt: z.string().datetime({ offset: true }),
  data: z
    .object({
      cart: z.array(z.record(z.string(), z.unknown())).max(300),
      sent: z.record(z.string(), z.unknown()),
      customerName: z.string().max(150).optional().default(''),
      customerPhone: z.string().max(30).optional().default(''),
      billPrintedAt: z.string().nullable().optional(),
      createdAt: z.string(),
    })
    .refine((d) => JSON.stringify(d).length < 200_000, 'Order too large'),
});

export const runningOrdersPushSchema = z.object({
  orders: z.array(runningOrderSyncSchema).max(100),
});

export type RunningOrderSyncInput = z.infer<typeof runningOrderSyncSchema>;

/** KOT tickets printed at a counter, for the kitchen display. */
export const kotSyncSchema = z.object({
  clientId: z.string().uuid(),
  deviceId: z.string().min(1).nullable().optional(),
  kotNumber: z.number().int().min(1).max(100_000),
  stationId: z.string().max(60).nullable().optional(),
  stationName: z.string().trim().min(1).max(40),
  orderLabel: z.string().trim().min(1).max(60),
  orderType,
  tableLabel: z.string().trim().max(50).nullable().optional(),
  billNumber: z.string().max(16).nullable().optional(),
  sentAt: z.string().datetime({ offset: true }),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(150),
        variantName: z.string().max(100).nullable().optional(),
        addons: z.array(z.string().max(100)).max(30).default([]),
        quantity: z
          .number()
          .int()
          .min(-999)
          .max(999)
          .refine((q) => q !== 0),
      }),
    )
    .min(1)
    .max(200),
});

export const kotsPushSchema = z.object({ kots: z.array(kotSyncSchema).max(100) });

export type KotSyncInput = z.infer<typeof kotSyncSchema>;
