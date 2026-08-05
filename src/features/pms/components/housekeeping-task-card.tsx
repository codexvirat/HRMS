'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

import { updateHousekeepingStatus } from '../actions/housekeeping.action';

export function HousekeepingTaskCard({
  taskId,
  roomNumber,
  floor,
  status,
}: {
  taskId: string;
  roomNumber: string;
  floor: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
}) {
  const [pending, startTransition] = useTransition();

  function setStatus(next: 'PENDING' | 'IN_PROGRESS' | 'DONE') {
    startTransition(async () => {
      const result = await updateHousekeepingStatus(taskId, next);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Card>
      <CardContent className="flex items-center justify-between pt-6">
        <div>
          <p className="font-medium">
            Room {roomNumber}{' '}
            {floor && <span className="text-muted-foreground">(Floor {floor})</span>}
          </p>
          <Badge variant="secondary" className="mt-1">
            {status === 'PENDING' ? 'Pending' : 'In progress'}
          </Badge>
        </div>
        <div className="flex gap-2">
          {status === 'PENDING' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatus('IN_PROGRESS')}
              disabled={pending}
            >
              Start
            </Button>
          )}
          <Button size="sm" onClick={() => setStatus('DONE')} disabled={pending}>
            {pending ? 'Saving...' : 'Mark clean'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
