// Pure occupancy/ADR/RevPAR math, deliberately free of any Prisma/env
// import so it can be unit tested without pulling in the database/env
// validation chain (same rationale as finance's report-math.ts and pos's
// order-totals.ts).

function toDateOnly(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Whole nights between two date-only boundaries, `checkOut` exclusive. */
export function nightsBetween(checkIn: Date, checkOut: Date): number {
  const ms = toDateOnly(checkOut).getTime() - toDateOnly(checkIn).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

/** Nights of a [checkIn, checkOut) stay that fall inside a [rangeFrom, rangeTo) window. */
export function nightsOverlap(
  checkIn: Date,
  checkOut: Date,
  rangeFrom: Date,
  rangeTo: Date,
): number {
  const start = Math.max(toDateOnly(checkIn).getTime(), toDateOnly(rangeFrom).getTime());
  const end = Math.min(toDateOnly(checkOut).getTime(), toDateOnly(rangeTo).getTime());
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

/** Occupied room-nights as a percentage of available room-nights. */
export function calculateOccupancyRate(
  occupiedRoomNights: number,
  availableRoomNights: number,
): number {
  if (availableRoomNights <= 0) return 0;
  return (occupiedRoomNights / availableRoomNights) * 100;
}

/** Average Daily Rate: room revenue earned per occupied room-night. */
export function calculateADR(roomRevenue: number, occupiedRoomNights: number): number {
  if (occupiedRoomNights <= 0) return 0;
  return roomRevenue / occupiedRoomNights;
}

/**
 * Revenue Per Available Room: room revenue spread across every available
 * room-night, occupied or not. Equivalent to ADR × occupancy rate, computed
 * directly from revenue/available-nights instead so it stays correct even
 * when availableRoomNights is zero (ADR would be undefined in that case).
 */
export function calculateRevPAR(roomRevenue: number, availableRoomNights: number): number {
  if (availableRoomNights <= 0) return 0;
  return roomRevenue / availableRoomNights;
}
