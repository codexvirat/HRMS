import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { BlogPost } from '../data/blog-posts';

export function BlogCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`}>
      <Card className="hover:border-primary/50 h-full transition-colors">
        <CardHeader>
          <Badge variant="secondary" className="w-fit">
            {post.category}
          </Badge>
          <CardTitle className="mt-2">{post.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">{post.excerpt}</p>
          <p className="text-muted-foreground mt-4 text-xs">
            {post.author} &middot; {new Date(post.publishedAt).toLocaleDateString()}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}
