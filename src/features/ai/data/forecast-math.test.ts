import { describe, expect, it } from 'vitest';

import {
  daysUntilStockout,
  fitLinearRegression,
  linearRegressionForecast,
  weightedDayOfWeekForecast,
} from './forecast-math';

describe('fitLinearRegression', () => {
  it('recovers the exact slope/intercept of a perfectly linear series', () => {
    // y = 3 + 2x for x = 0..4
    const series = [0, 1, 2, 3, 4].map((x) => ({ x, y: 3 + 2 * x }));
    const { slope, intercept } = fitLinearRegression(series);
    expect(slope).toBeCloseTo(2, 10);
    expect(intercept).toBeCloseTo(3, 10);
  });

  it('returns a flat line at the single value for a one-point series', () => {
    expect(fitLinearRegression([{ x: 5, y: 42 }])).toEqual({ slope: 0, intercept: 42 });
  });

  it('returns a flat line at the mean for an empty series', () => {
    expect(fitLinearRegression([])).toEqual({ slope: 0, intercept: 0 });
  });

  it('does not divide by zero when every x value is identical', () => {
    const series = [
      { x: 1, y: 10 },
      { x: 1, y: 20 },
      { x: 1, y: 30 },
    ];
    const { slope, intercept } = fitLinearRegression(series);
    expect(slope).toBe(0);
    expect(intercept).toBe(20);
  });
});

describe('linearRegressionForecast', () => {
  it('predicts the next N points of a known linear series exactly', () => {
    // y = 100 + 10x for x = 0..6 (a week of revenue growing by 10/day)
    const series = Array.from({ length: 7 }, (_, x) => ({ x, y: 100 + 10 * x }));
    const forecast = linearRegressionForecast(series, 3);

    expect(forecast).toHaveLength(3);
    expect(forecast[0]).toEqual({ x: 7, y: 170 });
    expect(forecast[1]).toEqual({ x: 8, y: 180 });
    expect(forecast[2]).toEqual({ x: 9, y: 190 });
  });

  it('returns an empty array when stepsAhead is 0 or negative', () => {
    const series = [{ x: 0, y: 1 }];
    expect(linearRegressionForecast(series, 0)).toEqual([]);
    expect(linearRegressionForecast(series, -1)).toEqual([]);
  });

  it('returns an empty array for an empty input series', () => {
    expect(linearRegressionForecast([], 5)).toEqual([]);
  });

  it('continues a flat series as a flat forecast', () => {
    const series = [0, 1, 2, 3].map((x) => ({ x, y: 50 }));
    const forecast = linearRegressionForecast(series, 2);
    expect(forecast[0].y).toBeCloseTo(50, 10);
    expect(forecast[1].y).toBeCloseTo(50, 10);
  });
});

describe('weightedDayOfWeekForecast', () => {
  it('forecasts an exact repeat of a known weekday pattern with zero variance', () => {
    // Two identical weeks: Saturday (day 6) = 100, every other day = 50.
    // Start on a Sunday (2026-08-02) so the 14-day window covers exactly two full weeks.
    const start = new Date('2026-08-02T00:00:00');
    const dailyValues = Array.from({ length: 14 }, (_, i) => {
      const date = new Date(start);
      date.setDate(date.getDate() + i);
      return { date, value: date.getDay() === 6 ? 100 : 50 };
    });

    const forecast = weightedDayOfWeekForecast(dailyValues, 7);
    expect(forecast).toHaveLength(7);
    for (const point of forecast) {
      expect(point.value).toBeCloseTo(point.date.getDay() === 6 ? 100 : 50, 10);
    }
  });

  it('weights more recent same-weekday observations higher than older ones', () => {
    // Three Mondays in a row (2026-08-03, 08-10, 08-17): 10, then 20, then 30.
    // A simple (unweighted) average would be 20; recency weighting should
    // pull the forecast above 20, toward the most recent value of 30.
    const dailyValues = [
      { date: new Date('2026-08-03T00:00:00'), value: 10 },
      { date: new Date('2026-08-10T00:00:00'), value: 20 },
      { date: new Date('2026-08-17T00:00:00'), value: 30 },
    ];

    const forecast = weightedDayOfWeekForecast(dailyValues, 7);
    const nextMonday = forecast.find((p) => p.date.getDay() === 1);
    expect(nextMonday).toBeDefined();
    // Weighted average with weights 1,2,3: (10*1 + 20*2 + 30*3) / 6 = 23.33...
    expect(nextMonday!.value).toBeCloseTo((10 * 1 + 20 * 2 + 30 * 3) / 6, 10);
    expect(nextMonday!.value).toBeGreaterThan(20);
  });

  it('falls back to the overall average for a weekday with no historical observations', () => {
    // Only Mondays and Tuesdays in the history; forecasting far enough ahead
    // will hit weekdays never observed.
    const dailyValues = [
      { date: new Date('2026-08-03T00:00:00'), value: 40 }, // Monday
      { date: new Date('2026-08-04T00:00:00'), value: 60 }, // Tuesday
    ];
    const forecast = weightedDayOfWeekForecast(dailyValues, 7);
    const wednesday = forecast.find((p) => p.date.getDay() === 3);
    expect(wednesday).toBeDefined();
    expect(wednesday!.value).toBeCloseTo(50, 10); // overall average of 40 and 60
  });

  it('returns an empty array for an empty input', () => {
    expect(weightedDayOfWeekForecast([], 7)).toEqual([]);
  });

  it('returns an empty array when daysAhead is 0 or negative', () => {
    const dailyValues = [{ date: new Date('2026-08-03T00:00:00'), value: 40 }];
    expect(weightedDayOfWeekForecast(dailyValues, 0)).toEqual([]);
    expect(weightedDayOfWeekForecast(dailyValues, -3)).toEqual([]);
  });
});

describe('daysUntilStockout', () => {
  it('divides current quantity by the daily consumption rate', () => {
    expect(daysUntilStockout(100, 10)).toBe(10);
    expect(daysUntilStockout(45, 3)).toBe(15);
  });

  it('returns null when the consumption rate is exactly zero', () => {
    expect(daysUntilStockout(100, 0)).toBeNull();
  });

  it('returns null when the consumption rate is negligibly close to zero', () => {
    expect(daysUntilStockout(100, 1e-12)).toBeNull();
  });

  it('returns null for a non-finite consumption rate', () => {
    expect(daysUntilStockout(100, Infinity)).toBeNull();
    expect(daysUntilStockout(100, Number.NaN)).toBeNull();
  });

  it('returns 0 when current quantity is already at or below zero', () => {
    expect(daysUntilStockout(0, 5)).toBe(0);
    expect(daysUntilStockout(-2, 5)).toBe(0);
  });
});
