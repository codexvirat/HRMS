// Demand Forecast (predicted occupancy by day) — Prisma-backed. Phase 9's
// getHotelReport() only returns a single occupancy % for the whole range,
// not a per-day series, and bucketDatesByPeriod() in customer-math.ts buckets
// by ISO week/month, not by day — neither is reusable here, so this is the
// smallest new query needed: per-day occupied-room count over a trailing
// window, following the same "CHECKED_IN or CHECKED_OUT only" status filter
// hotel-metrics.ts already uses. The seasonality math itself
// (weightedDayOfWeekForecast) lives in forecast-math.ts.

import { prisma } from '@/core/infrastructure/db/prisma';

import { weightedDayOfWeekForecast, type DailyValue } from './forecast-math';

const ACTIVE_STATUSES = ['CHECKED_IN', 'CHECKED_OUT'] as const;
const DEFAULT_TRAILING_DAYS = 60;
const DEFAULT_FORECAST_DAYS = 14;

export interface DemandForecastPoint {
  date: string;
  predictedOccupancyRate: number;
}

export interface DemandForecastResult {
  historical: { date: string; occupancyRate: number }[];
  forecast: DemandForecastPoint[];
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export async function getDemandForecast(
  organizationId: string,
  trailingDays: number = DEFAULT_TRAILING_DAYS,
  forecastDays: number = DEFAULT_FORECAST_DAYS,
): Promise<DemandForecastResult> {
  const totalRooms = await prisma.room.count({ where: { organizationId } });

  const to = startOfDay(new Date());
  const from = new Date(to);
  from.setDate(from.getDate() - trailingDays);

  const reservations =
    totalRooms === 0
      ? []
      : await prisma.reservation.findMany({
          where: {
            organizationId,
            status: { in: [...ACTIVE_STATUSES] },
            checkInDate: { lt: to },
            checkOutDate: { gt: from },
          },
          select: { checkInDate: true, checkOutDate: true },
        });

  const dailyValues: DailyValue[] = Array.from({ length: trailingDays }, (_, i) => {
    const day = new Date(from);
    day.setDate(day.getDate() + i);
    const nextDay = new Date(day);
    nextDay.setDate(nextDay.getDate() + 1);

    const occupiedRooms = reservations.filter(
      (r) => r.checkInDate < nextDay && r.checkOutDate > day,
    ).length;
    const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;
    return { date: day, value: occupancyRate };
  });

  const forecastRaw = weightedDayOfWeekForecast(dailyValues, forecastDays);

  return {
    historical: dailyValues.map((point) => ({
      date: formatDate(point.date),
      occupancyRate: Math.round(point.value * 10) / 10,
    })),
    forecast: forecastRaw.map((point) => ({
      date: formatDate(point.date),
      predictedOccupancyRate: Math.round(Math.min(100, Math.max(0, point.value)) * 10) / 10,
    })),
  };
}
