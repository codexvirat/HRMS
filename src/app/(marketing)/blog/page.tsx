import type { Metadata } from 'next';

import { BlogCard } from '@/features/marketing/components/blog-card';
import { PageHeader } from '@/features/marketing/components/page-header';
import { blogPosts } from '@/features/marketing/data/blog-posts';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Insights on hospitality operations, finance, and technology.',
};

export default function BlogPage() {
  return (
    <>
      <PageHeader title="Blog" description="Insights on hospitality operations and technology." />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {blogPosts.map((post) => (
            <BlogCard key={post.slug} post={post} />
          ))}
        </div>
      </div>
    </>
  );
}
