import type { Metadata } from 'next';

import { PageHeader } from '@/features/marketing/components/page-header';
import { StoryCard } from '@/features/marketing/components/story-card';
import { customerStories } from '@/features/marketing/data/customer-stories';

export const metadata: Metadata = {
  title: 'Customer Stories',
  description: 'How hotel and restaurant groups run their operations on this platform.',
};

export default function CustomerStoriesPage() {
  return (
    <>
      <PageHeader
        title="Customer stories"
        description="Real results from hotel and restaurant groups running on the platform."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2">
          {customerStories.map((story) => (
            <StoryCard key={story.slug} story={story} />
          ))}
        </div>
      </div>
    </>
  );
}
