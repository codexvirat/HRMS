import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { jobOpenings } from '@/features/marketing/data/jobs';
import { cn } from '@/lib/utils';

export function generateStaticParams() {
  return jobOpenings.map((job) => ({ slug: job.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const job = jobOpenings.find((j) => j.slug === slug);
  return { title: job?.title ?? 'Job opening', description: job?.description };
}

export default async function JobPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const job = jobOpenings.find((j) => j.slug === slug);

  if (!job) {
    notFound();
  }

  return (
    <article className="mx-auto max-w-2xl px-6 py-20">
      <Link href="/careers" className="text-muted-foreground text-sm hover:underline">
        &larr; Back to careers
      </Link>

      <div className="mt-6 flex flex-wrap gap-2">
        <Badge variant="secondary">{job.department}</Badge>
        <Badge variant="outline">{job.location}</Badge>
        <Badge variant="outline">{job.type}</Badge>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{job.title}</h1>
      <p className="mt-6 text-base leading-relaxed">{job.description}</p>

      <Link href="/contact" className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}>
        Apply for this role
      </Link>
    </article>
  );
}
