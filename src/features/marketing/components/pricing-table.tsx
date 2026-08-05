'use client';

import { Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

import { pricingPlans } from '../data/pricing-plans';
import { DemoBookingDialog } from './demo-booking-dialog';

export function PricingTable() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {pricingPlans.map((plan) => (
        <Card key={plan.slug} className={cn(plan.highlighted && 'border-primary shadow-lg')}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              {plan.name}
              {plan.highlighted && (
                <span className="bg-primary text-primary-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                  Popular
                </span>
              )}
            </CardTitle>
            <p className="text-muted-foreground text-sm">{plan.description}</p>
            <p className="mt-2 text-3xl font-semibold">
              {plan.monthlyPrice > 0 ? (
                <>
                  ${plan.monthlyPrice}
                  <span className="text-muted-foreground text-base font-normal">/mo</span>
                </>
              ) : (
                'Custom'
              )}
            </p>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm">
                  <Check className="text-primary size-4 shrink-0" />
                  {feature}
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter>
            <DemoBookingDialog
              trigger={
                <Button className="w-full" variant={plan.highlighted ? 'default' : 'outline'}>
                  {plan.monthlyPrice > 0 ? 'Book a demo' : 'Contact sales'}
                </Button>
              }
            />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
