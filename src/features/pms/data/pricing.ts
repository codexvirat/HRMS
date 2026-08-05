import { prisma } from '@/core/infrastructure/db/prisma';

function toDateOnly(date: Date | string): Date {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function eachNight(checkInDate: Date, checkOutDate: Date): Date[] {
  const nights: Date[] = [];
  const cursor = toDateOnly(checkInDate);
  const end = toDateOnly(checkOutDate);
  while (cursor < end) {
    nights.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return nights;
}

/**
 * Dynamic pricing: sums the effective nightly rate for every night of the
 * stay, using a per-date RateOverride when one exists and falling back to
 * the room type's base rate otherwise.
 */
export async function computeStayTotal(
  organizationId: string,
  roomTypeId: string,
  checkInDate: Date,
  checkOutDate: Date,
) {
  const [roomType, overrides] = await Promise.all([
    prisma.roomType.findFirstOrThrow({
      where: { id: roomTypeId, organizationId },
      select: { baseRate: true },
    }),
    prisma.rateOverride.findMany({
      where: {
        organizationId,
        roomTypeId,
        date: { gte: toDateOnly(checkInDate), lt: toDateOnly(checkOutDate) },
      },
    }),
  ]);

  const overrideByDate = new Map(
    overrides.map((o) => [o.date.toISOString().slice(0, 10), Number(o.rate)]),
  );
  const nights = eachNight(checkInDate, checkOutDate);
  const baseRate = Number(roomType.baseRate);

  const nightlyRates = nights.map((date) => ({
    date,
    rate: overrideByDate.get(date.toISOString().slice(0, 10)) ?? baseRate,
  }));

  const total = nightlyRates.reduce((sum, n) => sum + n.rate, 0);
  const averageNightlyRate = nights.length > 0 ? total / nights.length : baseRate;

  return { nights: nights.length, total, averageNightlyRate, nightlyRates };
}
