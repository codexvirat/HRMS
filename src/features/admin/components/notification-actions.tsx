'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { sendSystemAlertEmailsAction } from '../actions/alert-email.action';
import { markAllNotificationsRead, markNotificationRead } from '../actions/notification.action';

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await markNotificationRead(notificationId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="ghost" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Marking...' : 'Mark read'}
    </Button>
  );
}

export function SendAlertEmailButton() {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await sendSystemAlertEmailsAction();
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      } else {
        toast.success(
          result.sentCount
            ? `Sent ${result.sentCount} alert email${result.sentCount === 1 ? '' : 's'}.`
            : 'No recipients to email.',
        );
      }
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Sending...' : 'Send alert email now'}
    </Button>
  );
}

export function MarkAllReadButton() {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await markAllNotificationsRead();
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Marking...' : 'Mark all as read'}
    </Button>
  );
}
