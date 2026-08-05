'use client';

import { useActionState, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { upsertRecipe } from '../actions/recipe.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface Line {
  itemId: string;
  unitId: string;
  quantity: string;
}

export function RecipeIngredientsForm({
  menuItemId,
  items,
  units,
  initialIngredients,
}: {
  menuItemId: string;
  items: { id: string; name: string; sku: string }[];
  units: { id: string; name: string; symbol: string }[];
  initialIngredients: { itemId: string; unitId: string; quantity: number }[];
}) {
  const [state, formAction, pending] = useActionState(upsertRecipe, initialState);
  const [lines, setLines] = useState<Line[]>(
    initialIngredients.length > 0
      ? initialIngredients.map((i) => ({
          itemId: i.itemId,
          unitId: i.unitId,
          quantity: String(i.quantity),
        }))
      : [{ itemId: '', unitId: '', quantity: '1' }],
  );

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  const ingredientsJson = JSON.stringify(lines.filter((line) => line.itemId && line.unitId));

  return (
    <form action={formAction} className="grid max-w-2xl gap-4">
      <input type="hidden" name="menuItemId" value={menuItemId} />
      <input type="hidden" name="ingredientsJson" value={ingredientsJson} />

      <div className="grid gap-2">
        {lines.map((line, index) => (
          <div key={index} className="flex items-end gap-2">
            <div className="grid flex-1 gap-1.5">
              <Label className="text-xs">Ingredient</Label>
              <Select
                value={line.itemId}
                onValueChange={(value) => updateLine(index, { itemId: value ?? '' })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select item" />
                </SelectTrigger>
                <SelectContent>
                  {items.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} ({item.sku})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid w-28 gap-1.5">
              <Label className="text-xs">Quantity</Label>
              <Input
                type="number"
                step="0.0001"
                min="0"
                value={line.quantity}
                onChange={(e) => updateLine(index, { quantity: e.target.value })}
              />
            </div>
            <div className="grid w-32 gap-1.5">
              <Label className="text-xs">Unit</Label>
              <Select
                value={line.unitId}
                onValueChange={(value) => updateLine(index, { unitId: value ?? '' })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Unit" />
                </SelectTrigger>
                <SelectContent>
                  {units.map((unit) => (
                    <SelectItem key={unit.id} value={unit.id}>
                      {unit.symbol}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
              disabled={lines.length === 1}
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setLines((prev) => [...prev, { itemId: '', unitId: '', quantity: '1' }])}
        >
          Add ingredient
        </Button>
        {state?.fieldErrors?.ingredients && (
          <p className="text-destructive text-xs">{state.fieldErrors.ingredients[0]}</p>
        )}
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
      {state?.success && (
        <p className="text-sm text-green-600 dark:text-green-500">Recipe saved.</p>
      )}

      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? 'Saving...' : 'Save recipe'}
      </Button>
    </form>
  );
}
