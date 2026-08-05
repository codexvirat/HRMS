import type { Metadata } from 'next';

import { FaqAccordion } from '@/features/marketing/components/faq-accordion';
import { PageHeader } from '@/features/marketing/components/page-header';

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Answers to common questions about the platform.',
};

export default function FaqPage() {
  return (
    <>
      <PageHeader title="Frequently asked questions" />
      <div className="px-6 pb-24">
        <FaqAccordion />
      </div>
    </>
  );
}
