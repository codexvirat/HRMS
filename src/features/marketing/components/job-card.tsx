import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { JobOpening } from '../data/jobs';

export function JobCard({ job }: { job: JobOpening }) {
  return (
    <Link href={`/careers/${job.slug}`}>
      <Card className="hover:border-primary/50 h-full transition-colors">
        <CardHeader>
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{job.department}</Badge>
            <Badge variant="outline">{job.location}</Badge>
            <Badge variant="outline">{job.type}</Badge>
          </div>
          <CardTitle className="mt-2">{job.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">{job.description}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
