'use client';

import { useQuery } from '@tanstack/react-query';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface HealthResponse {
  success: boolean;
  data?: { db: boolean; cache: boolean };
  error?: { code: string; message: string };
}

async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  return res.json();
}

export function HealthWidget() {
  const { data, isLoading } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Foundation health check</CardTitle>
      </CardHeader>
      <CardContent className="flex gap-3">
        {isLoading ? (
          <>
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-6 w-24" />
          </>
        ) : (
          <>
            <StatusBadge label="Database" ok={data?.data?.db ?? false} />
            <StatusBadge label="Redis" ok={data?.data?.cache ?? false} />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StatusBadge({ label, ok }: { label: string; ok: boolean }) {
  return (
    <Badge variant={ok ? 'default' : 'destructive'}>
      {label}: {ok ? 'connected' : 'unreachable'}
    </Badge>
  );
}
