'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import { setCouponActive } from '../actions/coupon.action';

export function CouponActiveToggle({
  couponId,
  isActive,
}: {
  couponId: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await setCouponActive(couponId, !isActive);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <Button variant="outline" size="sm" onClick={handleClick} disabled={pending}>
      {pending ? 'Saving...' : isActive ? 'Deactivate' : 'Activate'}
    </Button>
  );
}
