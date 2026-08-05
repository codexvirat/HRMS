import type { Metadata } from 'next';

import { PageHeader } from '@/features/marketing/components/page-header';
import { PricingTable } from '@/features/marketing/components/pricing-table';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Simple, transparent pricing for single properties and multi-property chains.',
};

export default function PricingPage() {
  return (
    <>
      <PageHeader
        title="Simple, transparent pricing"
        description="Start with one property, scale to a chain. No hidden fees."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <PricingTable />
      </div>
    </>
  );
}
