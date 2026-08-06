'use client';

import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

import type { RevenueForecastResult } from '../data/revenue-forecast';

const chartConfig = {
  revenue: { label: 'Actual revenue', color: 'var(--chart-1)' },
  predictedRevenue: { label: 'Forecast', color: 'var(--chart-2)' },
} satisfies ChartConfig;

// Same recharts + ChartContainer approach as Phase 9's revenue-bar-chart.tsx
// / the dashboard's revenue-chart-card.tsx, extended to two series (actual
// vs. forecast) on one timeline instead of a new charting pattern.
export function RevenueForecastChart({ result }: { result: RevenueForecastResult }) {
  const data = [
    ...result.historical.map((point) => ({
      date: point.date,
      revenue: point.revenue,
      predictedRevenue: undefined,
    })),
    ...result.forecast.map((point) => ({
      date: point.date,
      revenue: undefined,
      predictedRevenue: point.predictedRevenue,
    })),
  ];

  return (
    <ChartContainer config={chartConfig} className="h-72 w-full">
      <LineChart data={data}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          dataKey="revenue"
          stroke="var(--color-revenue)"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
        />
        <Line
          dataKey="predictedRevenue"
          stroke="var(--color-predictedRevenue)"
          strokeWidth={2}
          strokeDasharray="4 4"
          dot={false}
          connectNulls={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
