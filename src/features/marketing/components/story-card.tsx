import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { CustomerStory } from '../data/customer-stories';

export function StoryCard({ story }: { story: CustomerStory }) {
  return (
    <Link href={`/customer-stories/${story.slug}`}>
      <Card className="hover:border-primary/50 h-full transition-colors">
        <CardHeader>
          <p className="text-muted-foreground text-sm">{story.industry}</p>
          <CardTitle className="mt-1">{story.customer}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">{story.summary}</p>
          <blockquote className="mt-4 border-l-2 pl-3 text-sm italic">
            &ldquo;{story.quote}&rdquo;
          </blockquote>
        </CardContent>
      </Card>
    </Link>
  );
}
