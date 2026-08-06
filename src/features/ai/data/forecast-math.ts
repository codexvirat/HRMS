// Pure, Prisma-free forecasting math — deliberately free of any DB/env
// import so it can be unit tested directly, same rationale as hotel-math.ts
// / pos-math.ts / customer-math.ts in the Reports feature. Per the Phase 12
// scoping note, forecasting is legitimate statistical time-series math over
// this platform's own historical data — no LLM/external API involved.

export interface RegressionPoint {
  x: number;
  y: number;
}

export interface LinearRegressionCoefficients {
  slope: number;
  intercept: number;
}

/**
 * Ordinary least-squares fit of y = intercept + slope * x. Returns a flat
 * line (slope 0, intercept = the single/only y value, or 0 for an empty
 * series) when there isn't enough data to fit a trend, rather than dividing
 * by zero.
 */
export function fitLinearRegression(series: RegressionPoint[]): LinearRegressionCoefficients {
  const n = series.length;
  if (n === 0) return { slope: 0, intercept: 0 };
  if (n === 1) return { slope: 0, intercept: series[0].y };

  const sumX = series.reduce((sum, p) => sum + p.x, 0);
  const sumY = series.reduce((sum, p) => sum + p.y, 0);
  const sumXY = series.reduce((sum, p) => sum + p.x * p.y, 0);
  const sumXX = series.reduce((sum, p) => sum + p.x * p.x, 0);

  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) {
    // All x values identical — no meaningful slope; fall back to the mean.
    return { slope: 0, intercept: sumY / n };
  }

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

/**
 * Fits a simple least-squares line to `series` and projects the next
 * `stepsAhead` points, continuing the same x-spacing as the input series
 * (x = lastX + 1, lastX + 2, ...). Used for Revenue Prediction.
 */
export function linearRegressionForecast(
  series: RegressionPoint[],
  stepsAhead: number,
): RegressionPoint[] {
  if (stepsAhead <= 0 || series.length === 0) return [];

  const { slope, intercept } = fitLinearRegression(series);
  const lastX = series[series.length - 1].x;

  return Array.from({ length: stepsAhead }, (_, i) => {
    const x = lastX + i + 1;
    return { x, y: intercept + slope * x };
  });
}

export interface DailyValue {
  date: Date;
  value: number;
}

/**
 * Forecasts the next `daysAhead` daily values by averaging historical values
 * that fall on the same day of the week, weighting more recent occurrences
 * higher (linear recency weight: the i-th chronological observation gets
 * weight i+1). This captures weekly seasonality (e.g. weekends busier than
 * weekdays) without needing a full seasonal-decomposition model. Used for
 * Demand Forecast (predicted occupancy by day).
 *
 * A weekday with no historical observations falls back to the overall
 * average of all historical values.
 */
export function weightedDayOfWeekForecast(
  dailyValues: DailyValue[],
  daysAhead: number,
): DailyValue[] {
  if (daysAhead <= 0) return [];
  if (dailyValues.length === 0) {
    return [];
  }

  const sorted = [...dailyValues].sort((a, b) => a.date.getTime() - b.date.getTime());

  const byWeekday = new Map<number, { weightedSum: number; weightTotal: number }>();
  sorted.forEach((entry, index) => {
    const weekday = entry.date.getDay();
    const weight = index + 1; // more recent (higher index) => higher weight
    const bucket = byWeekday.get(weekday) ?? { weightedSum: 0, weightTotal: 0 };
    bucket.weightedSum += entry.value * weight;
    bucket.weightTotal += weight;
    byWeekday.set(weekday, bucket);
  });

  const overallAverage = sorted.reduce((sum, entry) => sum + entry.value, 0) / sorted.length;
  const lastDate = sorted[sorted.length - 1].date;

  return Array.from({ length: daysAhead }, (_, i) => {
    const date = new Date(lastDate);
    date.setDate(date.getDate() + i + 1);
    const bucket = byWeekday.get(date.getDay());
    const value =
      bucket && bucket.weightTotal > 0 ? bucket.weightedSum / bucket.weightTotal : overallAverage;
    return { date, value };
  });
}

/**
 * Days until `currentQuantity` is depleted at `recentDailyConsumptionRate`
 * units/day. Returns `null` — the Infinity-equivalent sentinel — when the
 * consumption rate is at or near zero (nothing to divide by, and "will never
 * run out on current trend" is the honest answer), rather than returning
 * `Infinity` itself, which JSON-serializes to `null` anyway and is awkward
 * to sort/compare in the UI.
 */
export function daysUntilStockout(
  currentQuantity: number,
  recentDailyConsumptionRate: number,
): number | null {
  const CONSUMPTION_EPSILON = 1e-9;
  if (
    !Number.isFinite(recentDailyConsumptionRate) ||
    recentDailyConsumptionRate <= CONSUMPTION_EPSILON
  ) {
    return null;
  }
  if (currentQuantity <= 0) return 0;
  return currentQuantity / recentDailyConsumptionRate;
}
