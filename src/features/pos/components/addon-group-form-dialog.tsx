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

import { saveAddonGroup } from '../actions/menu-billing.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface Row {
  key: number;
  name: string;
  price: string;
}

let nextKey = 1;

export interface AddonGroupValue {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  addons: { name: string; price: number }[];
}

export function AddonGroupFormDialog({ group }: { group?: AddonGroupValue }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(saveAddonGroup, initialState);
  const [rows, setRows] = useState<Row[]>(() =>
    group && group.addons.length > 0
      ? group.addons.map((a) => ({ key: nextKey++, name: a.name, price: String(a.price) }))
      : [{ key: nextKey++, name: '', price: '' }],
  );

  useEffect(() => {
    if (state?.success) {
      toast.success('Add-on group saved.');
      setOpen(false);
    }
  }, [state]);

  const err = (key: string) => state?.fieldErrors?.[key]?.[0];
  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          group ? (
            <Button variant="outline" size="sm">
              Edit
            </Button>
          ) : (
            <Button variant="outline">Add add-on group</Button>
          )
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{group ? `Edit ${group.name}` : 'New add-on group'}</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          {group && <input type="hidden" name="id" value={group.id} />}
          <div className="grid gap-1.5">
            <Label htmlFor="ag-name">Group name</Label>
            <Input
              id="ag-name"
              name="name"
              defaultValue={group?.name}
              placeholder="Extra toppings"
            />
            {err('name') && <p className="text-destructive text-xs">{err('name')}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ag-min">Min to choose</Label>
              <Input
                id="ag-min"
                name="minSelect"
                type="number"
                min={0}
                defaultValue={group?.minSelect ?? 0}
              />
              {err('minSelect') && <p className="text-destructive text-xs">{err('minSelect')}</p>}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ag-max">Max (0 = no limit)</Label>
              <Input
                id="ag-max"
                name="maxSelect"
                type="number"
                min={0}
                defaultValue={group?.maxSelect ?? 0}
              />
              {err('maxSelect') && <p className="text-destructive text-xs">{err('maxSelect')}</p>}
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Add-ons</Label>
            {rows.map((row) => (
              <div key={row.key} className="flex gap-2">
                <Input
                  name="addonName"
                  value={row.name}
                  onChange={(e) => update(row.key, { name: e.target.value })}
                  placeholder="Extra cheese"
                  aria-label="Add-on name"
                />
                <Input
                  name="addonPrice"
                  value={row.price}
                  onChange={(e) => update(row.key, { price: e.target.value })}
                  placeholder="30"
                  inputMode="decimal"
                  aria-label="Add-on price"
                  className="w-24"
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
              .filter(([k]) => k.startsWith('addons'))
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
              Add add-on
            </Button>
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save group'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
