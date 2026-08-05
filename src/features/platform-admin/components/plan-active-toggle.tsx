'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';

import { togglePlanActive } from '../actions/plan.action';

export function PlanActiveToggle({ planId, isActive }: { planId: string; isActive: boolean }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await togglePlanActive(planId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <button type="button" onClick={handleClick} disabled={pending} className="cursor-pointer">
      <Badge variant={isActive ? 'secondary' : 'outline'}>
        {pending ? 'Updating...' : isActive ? 'Active' : 'Inactive'}
      </Badge>
    </button>
  );
}
