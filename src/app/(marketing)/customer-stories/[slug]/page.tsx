import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { customerStories } from '@/features/marketing/data/customer-stories';

export function generateStaticParams() {
  return customerStories.map((story) => ({ slug: story.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = customerStories.find((s) => s.slug === slug);
  return { title: story?.customer ?? 'Customer story', description: story?.summary };
}

export default async function CustomerStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = customerStories.find((s) => s.slug === slug);

  if (!story) {
    notFound();
  }

  return (
    <article className="mx-auto max-w-2xl px-6 py-20">
      <Link href="/customer-stories" className="text-muted-foreground text-sm hover:underline">
        &larr; Back to customer stories
      </Link>

      <p className="text-muted-foreground mt-6 text-sm">{story.industry}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{story.customer}</h1>
      <p className="mt-6 text-base leading-relaxed">{story.summary}</p>

      <blockquote className="mt-8 border-l-2 pl-4 text-lg italic">
        &ldquo;{story.quote}&rdquo;
        <footer className="text-muted-foreground mt-2 text-sm not-italic">
          &mdash; {story.quoteAuthor}, {story.customer}
        </footer>
      </blockquote>

      <div className="mt-8">
        <h2 className="text-sm font-semibold">Results</h2>
        <ul className="mt-3 space-y-1">
          {story.results.map((result) => (
            <li key={result} className="text-muted-foreground text-sm">
              &bull; {result}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
