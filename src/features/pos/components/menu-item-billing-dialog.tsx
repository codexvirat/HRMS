'use client';

import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { updateMenuItemBilling } from '../actions/menu-billing.action';
import type { ActionResult } from '../actions/action-result';
import { GST_RATES } from '../schemas/menu-billing.schema';

const initialState: ActionResult | null = null;

interface Row {
  key: number;
  name: string;
  price: string;
}

let nextKey = 1;

export interface MenuItemBillingProps {
  item: {
    id: string;
    name: string;
    price: number;
    shortCode: string | null;
    gstRatePercent: number | null;
    hsnSac: string | null;
    variants: { name: string; price: number }[];
    addonGroupIds: string[];
    stationId: string | null;
  };
  addonGroups: { id: string; name: string; addonCount: number }[];
  stations: { id: string; name: string }[];
  defaultGstRatePercent: number;
}

const selectClass =
  'border-input dark:bg-input/30 h-8 w-full rounded-lg border bg-transparent px-2.5 text-sm';

export function MenuItemBillingDialog({
  item,
  addonGroups,
  stations,
  defaultGstRatePercent,
}: MenuItemBillingProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateMenuItemBilling.bind(null, item.id),
    initialState,
  );
  const [rows, setRows] = useState<Row[]>(() =>
    item.variants.map((v) => ({ key: nextKey++, name: v.name, price: String(v.price) })),
  );

  useEffect(() => {
    if (state?.success) {
      toast.success(`${item.name} updated.`);
      setOpen(false);
    }
  }, [state, item.name]);

  const err = (key: string) => state?.fieldErrors?.[key]?.[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Billing options
          </Button>
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item.name} — billing options</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor={`sc-${item.id}`}>Short code</Label>
              <Input
                id={`sc-${item.id}`}
                name="shortCode"
                defaultValue={item.shortCode ?? ''}
                placeholder="PBM"
                className="uppercase"
              />
              {err('shortCode') && <p className="text-destructive text-xs">{err('shortCode')}</p>}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`gst-${item.id}`}>GST %</Label>
              <select
                id={`gst-${item.id}`}
                name="gstRatePercent"
                defaultValue={item.gstRatePercent != null ? String(item.gstRatePercent) : ''}
                className={selectClass}
              >
                <option value="">Default ({defaultGstRatePercent}%)</option>
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
              {err('gstRatePercent') && (
                <p className="text-destructive text-xs">{err('gstRatePercent')}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`hsn-${item.id}`}>HSN/SAC</Label>
              <Input
                id={`hsn-${item.id}`}
                name="hsnSac"
                defaultValue={item.hsnSac ?? ''}
                placeholder="996331"
                inputMode="numeric"
              />
              {err('hsnSac') && <p className="text-destructive text-xs">{err('hsnSac')}</p>}
            </div>
          </div>

          <div className="grid gap-2">
            <Label>Variants</Label>
            <p className="text-muted-foreground text-xs">
              E.g. Half / Full. When an item has variants, the cashier must pick one and its price
              replaces the base price ({item.price}).
            </p>
            {rows.map((row) => (
              <div key={row.key} className="flex gap-2">
                <Input
                  name="variantName"
                  value={row.name}
                  onChange={(e) =>
                    setRows((rs) =>
                      rs.map((r) => (r.key === row.key ? { ...r, name: e.target.value } : r)),
                    )
                  }
                  placeholder="Half"
                  aria-label="Variant name"
                />
                <Input
                  name="variantPrice"
                  value={row.price}
                  onChange={(e) =>
                    setRows((rs) =>
                      rs.map((r) => (r.key === row.key ? { ...r, price: e.target.value } : r)),
                    )
                  }
                  placeholder="180"
                  inputMode="decimal"
                  aria-label="Variant price"
                  className="w-28"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                >
                  Remove
                </Button>
              </div>
            ))}
            {Object.entries(state?.fieldErrors ?? {})
              .filter(([k]) => k.startsWith('variants'))
              .map(([k, v]) => (
                <p key={k} className="text-destructive text-xs">
                  {v[0]}
                </p>
              ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() => setRows((rs) => [...rs, { key: nextKey++, name: '', price: '' }])}
            >
              Add variant
            </Button>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={`station-${item.id}`}>KOT station</Label>
            <select
              id={`station-${item.id}`}
              name="stationId"
              defaultValue={item.stationId ?? ''}
              className={selectClass}
            >
              <option value="">Same as category</option>
              {stations.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-2">
            <Label>Add-on groups</Label>
            {addonGroups.length === 0 ? (
              <p className="text-muted-foreground text-xs">
                No add-on groups yet — create them in the Add-on groups section of this page.
              </p>
            ) : (
              <div className="grid gap-1">
                {addonGroups.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="addonGroupId"
                      value={g.id}
                      defaultChecked={item.addonGroupIds.includes(g.id)}
                    />
                    {g.name}
                    <span className="text-muted-foreground text-xs">({g.addonCount} add-ons)</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
