import type { Metadata } from 'next';

import { FeatureGrid } from '@/features/marketing/components/feature-grid';
import { PageHeader } from '@/features/marketing/components/page-header';

export const metadata: Metadata = {
  title: 'Features',
  description: 'PMS, POS, inventory, finance, and CRM — everything hospitality operators need.',
};

export default function FeaturesPage() {
  return (
    <>
      <PageHeader
        title="Everything your properties need"
        description="One platform covering front office, kitchen, inventory, and finance — for hotels, restaurants, and everything in between."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <FeatureGrid />
      </div>
    </>
  );
}
