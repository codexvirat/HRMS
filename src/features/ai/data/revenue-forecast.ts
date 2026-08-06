// Revenue Prediction — Prisma-backed. Reuses Phase 9's getReportsOverview()
// for the trailing daily PMS+POS revenue series rather than requerying
// Invoice/PosPayment directly (see overview.ts's own doc comment for how
// that series is bucketed: chartStart = to - chartDays, one point per day up
// to `to`'s calendar date exclusive). Only the regression + trend-labeling
// is new: linearRegressionForecast() in forecast-math.ts.

import { getReportsOverview } from '@/features/reports/data/overview';

import { fitLinearRegression, linearRegressionForecast } from './forecast-math';

const DEFAULT_TRAILING_DAYS = 60;
const DEFAULT_FORECAST_DAYS = 14;

export interface RevenueForecastPoint {
  date: string;
  predictedRevenue: number;
}

export interface RevenueForecastResult {
  historical: { date: string; revenue: number }[];
  forecast: RevenueForecastPoint[];
  /** Plain-language trend summary, e.g. "Trending up ~4%/week". */
  trendLabel: string;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function buildTrendLabel(weeklyChangePercent: number): string {
  const rounded = Math.round(Math.abs(weeklyChangePercent));
  if (rounded < 1) return 'Revenue is roughly flat week-over-week';
  return weeklyChangePercent > 0
    ? `Trending up ~${rounded}%/week`
    : `Trending down ~${rounded}%/week`;
}

export async function getRevenueForecast(
  organizationId: string,
  trailingDays: number = DEFAULT_TRAILING_DAYS,
  forecastDays: number = DEFAULT_FORECAST_DAYS,
): Promise<RevenueForecastResult> {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - trailingDays);

  const overview = await getReportsOverview(organizationId, { from, to });
  const series = overview.dailyRevenue;

  const points = series.map((point, index) => ({ x: index, y: point.revenue }));
  const { slope } = fitLinearRegression(points);
  const forecastPoints = linearRegressionForecast(points, forecastDays);

  // getReportsOverview buckets trailing days as [to - chartDays, to - 1 day]
  // (see that file's chartStart/chartDays derivation), so the day after the
  // last historical bucket lands on `to`'s own calendar date.
  const lastHistoricalDay = new Date(to);
  lastHistoricalDay.setDate(lastHistoricalDay.getDate() - 1);
  const startOfLastHistorical = startOfDay(lastHistoricalDay);

  const forecast: RevenueForecastPoint[] = forecastPoints.map((point, index) => {
    const date = new Date(startOfLastHistorical);
    date.setDate(date.getDate() + index + 1);
    return {
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      predictedRevenue: Math.max(0, point.y),
    };
  });

  const averageDaily =
    points.length > 0 ? points.reduce((sum, p) => sum + p.y, 0) / points.length : 0;
  const weeklyChangePercent = averageDaily > 0 ? ((slope * 7) / averageDaily) * 100 : 0;

  return {
    historical: series.map((point) => ({ date: point.date, revenue: point.revenue })),
    forecast,
    trendLabel: buildTrendLabel(weeklyChangePercent),
  };
}
