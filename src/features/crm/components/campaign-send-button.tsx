'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { sendCampaign } from '../actions/campaign.action';

export function CampaignSendButton({ campaignId }: { campaignId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    if (!window.confirm('Send this campaign now? This cannot be undone.')) return;
    startTransition(async () => {
      const result = await sendCampaign(campaignId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
        return;
      }
      toast.success(
        `Campaign sent to ${result.recipientCount} recipient${result.recipientCount === 1 ? '' : 's'}.`,
      );
    });
  }

  return (
    <Button size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Sending...' : 'Send'}
    </Button>
  );
}
