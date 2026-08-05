import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { blogPosts } from '@/features/marketing/data/blog-posts';

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);
  return { title: post?.title ?? 'Blog post', description: post?.excerpt };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    notFound();
  }

  return (
    <article className="mx-auto max-w-2xl px-6 py-20">
      <Link href="/blog" className="text-muted-foreground text-sm hover:underline">
        &larr; Back to blog
      </Link>

      <Badge variant="secondary" className="mt-6">
        {post.category}
      </Badge>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{post.title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {post.author} &middot; {new Date(post.publishedAt).toLocaleDateString()}
      </p>

      <div className="mt-8 text-base leading-relaxed">{post.content}</div>
    </article>
  );
}
