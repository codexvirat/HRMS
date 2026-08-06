'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { createPaymentLink } from '../actions/payment-link.action';

export interface PendingInvoiceOption {
  id: string;
  invoiceNumber: string;
  balance: number;
}

export function PaymentLinkCreateForm({
  invoices,
  stripeConfigured,
  razorpayConfigured,
}: {
  invoices: PendingInvoiceOption[];
  stripeConfigured: boolean;
  razorpayConfigured: boolean;
}) {
  const [invoiceId, setInvoiceId] = useState(invoices[0]?.id ?? '');
  const [provider, setProvider] = useState<'STRIPE' | 'RAZORPAY'>('STRIPE');
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleCreate() {
    if (!invoiceId) return;
    setCreatedUrl(null);
    startTransition(async () => {
      const result = await createPaymentLink(invoiceId, provider);
      if (!result.success) {
        toast.error(result.error ?? 'Could not create payment link.');
        return;
      }
      setCreatedUrl(result.url ?? null);
      toast.success('Payment link created.');
    });
  }

  async function copyLink() {
    if (!createdUrl) return;
    await navigator.clipboard.writeText(createdUrl);
    toast.success('Link copied.');
  }

  if (invoices.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">No unpaid invoices to create a link for.</p>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Select value={invoiceId} onValueChange={(value) => setInvoiceId(value ?? '')}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Select invoice" />
            </SelectTrigger>
            <SelectContent>
              {invoices.map((invoice) => (
                <SelectItem key={invoice.id} value={invoice.id}>
                  {invoice.invoiceNumber} · ${invoice.balance.toFixed(2)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Select value={provider} onValueChange={(v) => setProvider(v as 'STRIPE' | 'RAZORPAY')}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="STRIPE">
                Stripe{!stripeConfigured ? ' (not configured)' : ''}
              </SelectItem>
              <SelectItem value="RAZORPAY">
                Razorpay{!razorpayConfigured ? ' (not configured)' : ''}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleCreate} disabled={pending || !invoiceId}>
          {pending ? 'Creating...' : 'Create payment link'}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Without a live API key, link creation will fail with a clear error rather than crashing —
        this is expected until real Stripe/Razorpay credentials are added to the environment.
      </p>
      {createdUrl && (
        <div className="bg-muted flex items-center justify-between gap-2 rounded-md border p-2">
          <code className="truncate text-xs">{createdUrl}</code>
          <Button type="button" size="sm" variant="outline" onClick={copyLink}>
            Copy
          </Button>
        </div>
      )}
    </div>
  );
}
