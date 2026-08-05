import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { marketingFeatures } from '../data/features';

export function FeatureGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {marketingFeatures.map((feature) => (
        <Card key={feature.title}>
          <CardHeader>
            <feature.icon className="text-primary size-6" />
            <CardTitle className="mt-2">{feature.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">{feature.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
