'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

const QUICK_REASONS = ['Wrong item billed', 'Customer left', 'Duplicate bill', 'Payment failed'];

/** Asks for a reason before cancelling a bill (owner/admin/manager only). */
export function BillingCancelDialog({
  billNumber,
  total,
  onConfirm,
  onClose,
}: {
  billNumber: string;
  total: string;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const valid = reason.trim().length >= 3;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Cancel bill {billNumber} ({total})?
          </DialogTitle>
        </DialogHeader>
        <p className="text-muted-foreground text-sm">
          The bill stays in the series marked CANCELLED. Stock, accounts and loyalty points are
          reversed when it syncs.
        </p>
        <div className="flex flex-wrap gap-1">
          {QUICK_REASONS.map((r) => (
            <Button key={r} size="sm" variant="outline" onClick={() => setReason(r)}>
              {r}
            </Button>
          ))}
        </div>
        <Input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason"
          aria-label="Cancellation reason"
          autoFocus
        />
        <DialogFooter>
          <Button variant="destructive" disabled={!valid} onClick={() => onConfirm(reason.trim())}>
            Cancel bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
