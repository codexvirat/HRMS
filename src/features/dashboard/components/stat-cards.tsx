import { BedDouble, CreditCard, TrendingUp, Wallet } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export function StatCards({ data }: { data: DashboardData }) {
  const occupancyPct =
    data.occupancy.totalRooms > 0
      ? Math.round((data.occupancy.occupiedRooms / data.occupancy.totalRooms) * 100)
      : 0;

  const stats = [
    {
      label: 'Revenue',
      value: formatCurrency(data.revenue.total),
      icon: TrendingUp,
      hint: 'All-time',
    },
    {
      label: "Today's sales",
      value: formatCurrency(data.todaysSales),
      icon: Wallet,
      hint: 'Hotel + restaurant',
    },
    {
      label: 'Occupancy',
      value: `${occupancyPct}%`,
      icon: BedDouble,
      hint: `${data.occupancy.occupiedRooms} of ${data.occupancy.totalRooms} rooms`,
    },
    {
      label: 'Pending payments',
      value: formatCurrency(data.pendingPayments.total),
      icon: CreditCard,
      hint: `${data.pendingPayments.count} outstanding`,
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-sm font-medium">
              {stat.label}
            </CardTitle>
            <stat.icon className="text-muted-foreground size-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold">{stat.value}</div>
            <p className="text-muted-foreground mt-1 text-xs">{stat.hint}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
