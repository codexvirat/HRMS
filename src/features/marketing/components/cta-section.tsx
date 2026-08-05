import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { DemoBookingDialog } from './demo-booking-dialog';

export function CtaSection() {
  return (
    <section className="mx-auto max-w-4xl px-6 py-20 text-center">
      <div className="bg-card rounded-2xl border px-8 py-16">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Ready to run your properties on one platform?
        </h2>
        <p className="text-muted-foreground mx-auto mt-4 max-w-xl">
          Book a walkthrough and see how PMS, POS, inventory, and finance work together.
        </p>
        <div className="mt-8">
          <DemoBookingDialog
            trigger={
              <Button size="lg">
                Book a demo
                <ArrowRight />
              </Button>
            }
          />
        </div>
      </div>
    </section>
  );
}
