'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import {
  pushAiosellInventoryNow,
  pushAiosellRatesNow,
  testAiosellConnection,
} from '../actions/aiosell.action';
import type { ActionResult } from '../actions/action-result';

export function AiosellSyncButtons({ connected }: { connected: boolean }) {
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, okMessage: string) {
    startTransition(async () => {
      const result = await action();
      if (result.success) toast.success(okMessage);
      else toast.error(result.error ?? 'Something went wrong.');
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => run(testAiosellConnection, 'Aiosell responded — connection works.')}
      >
        Test connection
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={pending || !connected}
        onClick={() => run(pushAiosellInventoryNow, 'Inventory pushed for the next 365 days.')}
      >
        Push inventory now
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={pending || !connected}
        onClick={() => run(pushAiosellRatesNow, 'Rates pushed for the next 365 days.')}
      >
        Push rates now
      </Button>
      {pending && <span className="text-muted-foreground self-center text-xs">Working…</span>}
    </div>
  );
}
