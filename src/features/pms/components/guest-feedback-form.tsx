'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import { submitGuestFeedback } from '../actions/feedback.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function GuestFeedbackForm({ reservationId }: { reservationId: string }) {
  const action = submitGuestFeedback.bind(null, reservationId);
  const [state, formAction, pending] = useActionState(action, initialState);

  if (state?.success) {
    return <p className="text-muted-foreground text-sm">Thanks for the feedback!</p>;
  }

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="feedback-rating">Rating</Label>
        <Select name="rating" required>
          <SelectTrigger id="feedback-rating" className="w-full">
            <SelectValue placeholder="Select a rating" />
          </SelectTrigger>
          <SelectContent>
            {[5, 4, 3, 2, 1].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} / 5
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="feedback-comment">Comment</Label>
        <Textarea id="feedback-comment" name="comment" rows={3} />
      </div>
      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? 'Submitting...' : 'Submit feedback'}
      </Button>
    </form>
  );
}
