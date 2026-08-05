// Pure order-total math, deliberately free of any Prisma/env import so it
// can be unit-tested without pulling in the database/env-validation chain.

export interface OrderTotals {
  subtotal: number;
  discountAmount: number;
  tipAmount: number;
  taxAmount: number;
  total: number;
  paid: number;
  balance: number;
}

export function computeOrderTotals(order: {
  items: { quantity: number; unitPrice: unknown }[];
  discountAmount: unknown;
  tipAmount: unknown;
  taxAmount: unknown;
  payments: { amount: unknown }[];
}): OrderTotals {
  const subtotal = order.items.reduce(
    (sum, item) => sum + item.quantity * Number(item.unitPrice),
    0,
  );
  const discountAmount = Number(order.discountAmount);
  const tipAmount = Number(order.tipAmount);
  const taxAmount = Number(order.taxAmount);
  const total = Math.max(0, subtotal - discountAmount) + tipAmount + taxAmount;
  const paid = order.payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return {
    subtotal,
    discountAmount,
    tipAmount,
    taxAmount,
    total,
    paid,
    balance: Math.max(0, total - paid),
  };
}
