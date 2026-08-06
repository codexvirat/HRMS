'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { DeleteButton } from '@/components/shared/delete-button';

import { deleteChannelConnection, syncChannel } from '../actions/channel-connection.action';

export function ChannelConnectionRowActions({
  connectionId,
  channelLabel,
}: {
  connectionId: string;
  channelLabel: string;
}) {
  const [pending, startTransition] = useTransition();

  function handleSync() {
    startTransition(async () => {
      const result = await syncChannel(connectionId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="sm" onClick={handleSync} disabled={pending}>
        {pending ? 'Syncing...' : 'Sync now'}
      </Button>
      <DeleteButton
        action={deleteChannelConnection.bind(null, connectionId)}
        confirmMessage={`Remove the ${channelLabel} connection?`}
      />
    </div>
  );
}
