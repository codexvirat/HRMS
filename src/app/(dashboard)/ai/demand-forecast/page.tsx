import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { DemandForecastChart } from '@/features/ai/components/demand-forecast-chart';
import { getDemandForecast } from '@/features/ai/data/demand-forecast';

export default async function DemandForecastPage() {
  const organizationId = await requireActiveOrganizationId();
  const result = await getDemandForecast(organizationId);

  const averageForecastOccupancy =
    result.forecast.length > 0
      ? result.forecast.reduce((sum, p) => sum + p.predictedOccupancyRate, 0) /
        result.forecast.length
      : 0;

  return (
    <div className="grid gap-6">
      <Card className="sm:max-w-sm">
        <CardHeader>
          <CardTitle>Average predicted occupancy — next {result.forecast.length} days</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold">{averageForecastOccupancy.toFixed(1)}%</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Weighted by day-of-week from the last {result.historical.length} days, giving more
            recent weeks more weight (captures weekly patterns like busier weekends).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Actual vs. predicted daily occupancy</CardTitle>
        </CardHeader>
        <CardContent>
          {result.historical.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Not enough reservation history yet to build a forecast.
            </p>
          ) : (
            <DemandForecastChart result={result} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
