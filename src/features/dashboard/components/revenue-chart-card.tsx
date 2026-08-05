'use client';

import { LineChart as LineChartIcon } from 'lucide-react';
import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

const chartConfig = {
  revenue: { label: 'Revenue', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function RevenueChartCard({ series }: { series: DashboardData['revenueSeries'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Revenue over time</CardTitle>
      </CardHeader>
      <CardContent>
        {series.length === 0 ? (
          <EmptyState
            icon={LineChartIcon}
            title="No revenue data yet"
            description="Trends appear here once Finance is set up."
          />
        ) : (
          <ChartContainer config={chartConfig} className="h-64 w-full">
            <LineChart data={series}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={2} dot={false} />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
