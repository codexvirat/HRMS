import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { CtaSection } from '@/features/marketing/components/cta-section';
import { FeatureGrid } from '@/features/marketing/components/feature-grid';
import { Hero } from '@/features/marketing/components/hero';
import { PricingTable } from '@/features/marketing/components/pricing-table';
import { StoryCard } from '@/features/marketing/components/story-card';
import { customerStories } from '@/features/marketing/data/customer-stories';
import { cn } from '@/lib/utils';

export default function HomePage() {
  return (
    <>
      <Hero />

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Every module, one platform</h2>
          <p className="text-muted-foreground mt-3">
            From the front desk to the kitchen to the balance sheet.
          </p>
        </div>
        <div className="mt-10">
          <FeatureGrid />
        </div>
      </section>

      <section className="bg-muted/30 border-y">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight">Simple, transparent pricing</h2>
            <p className="text-muted-foreground mt-3">Start with one property, scale to a chain.</p>
          </div>
          <div className="mt-10">
            <PricingTable />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight">Trusted by operators</h2>
          <p className="text-muted-foreground mt-3">
            Real results from hotel and restaurant groups.
          </p>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {customerStories.map((story) => (
            <StoryCard key={story.slug} story={story} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link href="/customer-stories" className={cn(buttonVariants({ variant: 'outline' }))}>
            View all stories
          </Link>
        </div>
      </section>

      <CtaSection />
    </>
  );
}
