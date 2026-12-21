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

import { buildLine, validateSelection, type CartLine } from '../data/billing-cart';
import type { SnapshotItem } from '../data/billing-snapshot';

/** Variant + add-on picker shown when a tapped item has options. */
export function BillingItemOptionsDialog({
  item,
  money,
  onAdd,
  onClose,
}: {
  item: SnapshotItem;
  money: (value: number) => string;
  onAdd: (line: CartLine) => void;
  onClose: () => void;
}) {
  const [variantId, setVariantId] = useState<string | null>(
    item.variants.length === 1 ? item.variants[0].id : null,
  );
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const error = validateSelection(item, variantId, addonIds);
  const preview = buildLine(item, variantId, addonIds, quantity);

  function toggleAddon(groupMax: number, groupAddonIds: string[], id: string) {
    setAddonIds((current) => {
      if (current.includes(id)) return current.filter((a) => a !== id);
      const inGroup = current.filter((a) => groupAddonIds.includes(a));
      if (groupMax === 1) return [...current.filter((a) => !groupAddonIds.includes(a)), id];
      if (groupMax > 0 && inGroup.length >= groupMax) return current;
      return [...current, id];
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item.name}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!error) onAdd(preview);
          }}
        >
          {item.variants.length > 0 && (
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium">Choose one</legend>
              <div className="flex flex-wrap gap-2">
                {item.variants.map((v) => (
                  <Button
                    key={v.id}
                    type="button"
                    variant={variantId === v.id ? 'default' : 'outline'}
                    onClick={() => setVariantId(v.id)}
                  >
                    {v.name} · {money(v.price)}
                  </Button>
                ))}
              </div>
            </fieldset>
          )}
          {item.addonGroups.map((group) => {
            const ids = group.addons.map((a) => a.id);
            return (
              <fieldset key={group.id} className="grid gap-2">
                <legend className="mb-1 text-sm font-medium">
                  {group.name}{' '}
                  <span className="text-muted-foreground text-xs font-normal">
                    {group.minSelect > 0 ? `min ${group.minSelect}` : 'optional'}
                    {group.maxSelect > 0 ? `, max ${group.maxSelect}` : ''}
                  </span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {group.addons.map((a) => (
                    <Button
                      key={a.id}
                      type="button"
                      size="sm"
                      variant={addonIds.includes(a.id) ? 'default' : 'outline'}
                      onClick={() => toggleAddon(group.maxSelect, ids, a.id)}
                    >
                      {a.name} {a.price > 0 ? `+${money(a.price)}` : ''}
                    </Button>
                  ))}
                </div>
              </fieldset>
            );
          })}
          <div className="flex items-center gap-2">
            <span className="text-sm">Qty</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              −
            </Button>
            <span className="w-8 text-center font-medium">{quantity}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuantity((q) => Math.min(999, q + 1))}
            >
              +
            </Button>
          </div>
          {error && <p className="text-muted-foreground text-sm">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={Boolean(error)} className="w-full">
              Add · {money(preview.unitPrice * quantity)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
