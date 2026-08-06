'use client';

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

import type { DemandForecastResult } from '../data/demand-forecast';

const chartConfig = {
  occupancyRate: { label: 'Actual occupancy %', color: 'var(--chart-1)' },
  predictedOccupancyRate: { label: 'Forecast occupancy %', color: 'var(--chart-2)' },
} satisfies ChartConfig;

export function DemandForecastChart({ result }: { result: DemandForecastResult }) {
  const data = [
    ...result.historical.map((point) => ({
      date: point.date,
      occupancyRate: point.occupancyRate,
      predictedOccupancyRate: undefined,
    })),
    ...result.forecast.map((point) => ({
      date: point.date,
      occupancyRate: undefined,
      predictedOccupancyRate: point.predictedOccupancyRate,
    })),
  ];

  return (
    <ChartContainer config={chartConfig} className="h-72 w-full">
      <LineChart data={data}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis tickLine={false} axisLine={false} width={36} domain={[0, 100]} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          dataKey="occupancyRate"
          stroke="var(--color-occupancyRate)"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
        />
        <Line
          dataKey="predictedOccupancyRate"
          stroke="var(--color-predictedOccupancyRate)"
          strokeWidth={2}
          strokeDasharray="4 4"
          dot={false}
          connectNulls={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
