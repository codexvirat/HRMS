import type { Metadata } from 'next';

import { JobCard } from '@/features/marketing/components/job-card';
import { PageHeader } from '@/features/marketing/components/page-header';
import { jobOpenings } from '@/features/marketing/data/jobs';

export const metadata: Metadata = {
  title: 'Careers',
  description: 'Join the team building the operating system for hospitality.',
};

export default function CareersPage() {
  return (
    <>
      <PageHeader
        title="Join the team"
        description="We're building the operating system for hospitality businesses worldwide."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {jobOpenings.map((job) => (
            <JobCard key={job.slug} job={job} />
          ))}
        </div>
      </div>
    </>
  );
}
