'use client';

import { useActionState, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';

import { createOrder, type CreateOrderResult } from '../actions/order.action';
import { queueOfflineOrder } from '../offline/order-queue';
import { orderSchema } from '../schemas/order.schema';

const initialState: CreateOrderResult | null = null;

const TYPE_OPTIONS = [
  { value: 'DINE_IN', label: 'Dine-in' },
  { value: 'TAKEAWAY', label: 'Takeaway' },
  { value: 'DELIVERY', label: 'Delivery' },
] as const;

export function NewOrderForm({
  tables,
}: {
  tables: { id: string; name: string; capacity: number }[];
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createOrder, initialState);
  const [type, setType] = useState<'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>('DINE_IN');
  const [savingOffline, setSavingOffline] = useState(false);
  // Bumped after a successful offline save to remount the whole form —
  // native form.reset() doesn't clear Checkbox/RadioGroup's own React
  // state (they aren't plain <input>s under the hood), so without this the
  // previously-checked table stayed visibly checked after "reset".
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state?.success && state.orderId) {
      router.push(`/pos/orders/${state.orderId}`);
    }
  }, [state, router]);

  // No network to reach the Server Action, so this order can't be created
  // now — queue it in IndexedDB instead (see offline/order-queue.ts) and
  // sync automatically once back online (OfflineOrderSync, mounted in
  // pos/layout.tsx). Only "create a new order" is offline-capable; adding
  // items/checkout still need a live connection.
  //
  // Deliberately does NOT router.push() anywhere after queueing: App
  // Router client-side navigation still needs a network round-trip for the
  // destination route's RSC payload, so redirecting here would itself fail
  // offline (confirmed by testing against a real offline browser context —
  // it surfaced the browser's own network-error page instead of the
  // success toast). Staying put and resetting the form is what actually
  // works with no network at all.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (typeof navigator === 'undefined' || navigator.onLine) return;
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);
    const parsed = orderSchema.safeParse({
      type: formData.get('type'),
      tableIds: formData.getAll('tableIds'),
      customerName: formData.get('customerName') ?? '',
      customerPhone: formData.get('customerPhone') ?? '',
      deliveryAddress: formData.get('deliveryAddress') ?? '',
      notes: formData.get('notes') ?? '',
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please fix the errors below.');
      return;
    }

    setSavingOffline(true);
    try {
      await queueOfflineOrder(parsed.data);
      toast.success('Saved offline — this order will sync automatically once you reconnect.');
      form.reset();
      setType('DINE_IN');
      setFormKey((k) => k + 1);
    } catch {
      toast.error('Could not save this order offline on this device.');
    } finally {
      setSavingOffline(false);
    }
  }

  return (
    <form key={formKey} action={formAction} onSubmit={handleSubmit} className="grid max-w-lg gap-4">
      <div className="grid gap-1.5">
        <Label>Order type</Label>
        <RadioGroup
          name="type"
          value={type}
          onValueChange={(value) => setType(value as typeof type)}
          className="flex gap-4"
        >
          {TYPE_OPTIONS.map((option) => (
            <div key={option.value} className="flex items-center gap-2">
              <RadioGroupItem value={option.value} id={`type-${option.value}`} />
              <Label htmlFor={`type-${option.value}`} className="font-normal">
                {option.label}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      {type === 'DINE_IN' && (
        <div className="grid gap-1.5">
          <Label>Tables</Label>
          {tables.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No available tables. Add tables or wait for one to free up.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tables.map((table) => (
                <div key={table.id} className="flex items-center gap-2">
                  <Checkbox id={`table-${table.id}`} name="tableIds" value={table.id} />
                  <Label htmlFor={`table-${table.id}`} className="font-normal">
                    {table.name} ({table.capacity})
                  </Label>
                </div>
              ))}
            </div>
          )}
          {state?.fieldErrors?.tableIds && (
            <p className="text-destructive text-xs">{state.fieldErrors.tableIds[0]}</p>
          )}
        </div>
      )}

      {type !== 'DINE_IN' && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="order-customer-name">Customer name</Label>
            <Input id="order-customer-name" name="customerName" required />
            {state?.fieldErrors?.customerName && (
              <p className="text-destructive text-xs">{state.fieldErrors.customerName[0]}</p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="order-customer-phone">Phone</Label>
            <Input id="order-customer-phone" name="customerPhone" />
          </div>
        </>
      )}

      {type === 'DELIVERY' && (
        <div className="grid gap-1.5">
          <Label htmlFor="order-address">Delivery address</Label>
          <Textarea id="order-address" name="deliveryAddress" rows={2} required />
          {state?.fieldErrors?.deliveryAddress && (
            <p className="text-destructive text-xs">{state.fieldErrors.deliveryAddress[0]}</p>
          )}
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="order-notes">Notes</Label>
        <Textarea id="order-notes" name="notes" rows={2} />
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

      <Button type="submit" disabled={pending || savingOffline}>
        {pending ? 'Creating...' : savingOffline ? 'Saving offline...' : 'Create order'}
      </Button>
    </form>
  );
}
