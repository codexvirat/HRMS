// Pure AOV/peak-hours math, deliberately free of any Prisma/env import so
// it can be unit tested without pulling in the database/env validation
// chain (same rationale as hotel-math.ts and finance's report-math.ts).

export function calculateAverageOrderValue(orders: { total: number }[]): number {
  if (orders.length === 0) return 0;
  return orders.reduce((sum, order) => sum + order.total, 0) / orders.length;
}

export interface HourlyBucket {
  hour: number;
  count: number;
  revenue: number;
}

/**
 * Buckets orders into 24 hour-of-day slots (UTC, so the result is
 * deterministic regardless of server timezone). Always returns all 24
 * buckets, zero-filled, so a chart/table never has to special-case missing
 * hours.
 */
export function bucketOrdersByHour(orders: { at: Date; total: number }[]): HourlyBucket[] {
  const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: 0,
    revenue: 0,
  }));
  for (const order of orders) {
    const bucket = buckets[order.at.getUTCHours()];
    bucket.count += 1;
    bucket.revenue += order.total;
  }
  return buckets;
}
