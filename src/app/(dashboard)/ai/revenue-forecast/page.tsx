import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { RevenueForecastChart } from '@/features/ai/components/revenue-forecast-chart';
import { getRevenueForecast } from '@/features/ai/data/revenue-forecast';

export default async function RevenueForecastPage() {
  const organizationId = await requireActiveOrganizationId();
  const result = await getRevenueForecast(organizationId);

  const totalForecastRevenue = result.forecast.reduce((sum, p) => sum + p.predictedRevenue, 0);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{result.trendLabel}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Based on a simple least-squares fit over the last {result.historical.length} days of
              combined hotel + restaurant revenue.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Projected revenue — next {result.forecast.length} days</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">${totalForecastRevenue.toFixed(2)}</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Statistical projection, not a guarantee — treat as a planning signal.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Actual vs. predicted daily revenue</CardTitle>
        </CardHeader>
        <CardContent>
          {result.historical.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Not enough revenue history yet to build a forecast.
            </p>
          ) : (
            <RevenueForecastChart result={result} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
