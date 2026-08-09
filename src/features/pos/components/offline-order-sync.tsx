'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { flushQueuedOrders, getQueuedOrders } from '../offline/order-queue';

export function OfflineOrderSync() {
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshCount = useCallback(() => {
    getQueuedOrders()
      .then((orders) => setQueuedCount(orders.length))
      .catch(() => undefined);
  }, []);

  const sync = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await flushQueuedOrders();
      if (result.synced > 0) {
        toast.success(`Synced ${result.synced} offline order${result.synced === 1 ? '' : 's'}.`);
      }
      for (const rejection of result.rejected) {
        toast.error(`An offline order was rejected: ${rejection.error}`);
      }
    } finally {
      setSyncing(false);
      refreshCount();
    }
  }, [refreshCount]);

  useEffect(() => {
    refreshCount();
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, [refreshCount, sync]);

  if (queuedCount === 0) return null;

  return (
    <div className="flex items-center gap-2 border-b bg-amber-500/10 px-6 py-2 text-sm">
      <Badge variant="outline">
        {queuedCount} order{queuedCount === 1 ? '' : 's'} pending sync
      </Badge>
      <Button size="sm" variant="ghost" onClick={sync} disabled={syncing}>
        {syncing ? 'Syncing...' : 'Sync now'}
      </Button>
    </div>
  );
}
