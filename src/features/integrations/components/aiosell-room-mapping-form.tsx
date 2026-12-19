'use client';

import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { saveAiosellRoomMappings } from '../actions/aiosell.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

interface PlanRow {
  key: number;
  code: string;
  adjustment: string;
}

interface RoomTypeMapping {
  id: string;
  name: string;
  baseRate: number;
  cmRoomCode: string | null;
  ratePlans: { code: string; adjustment: number }[];
}

let nextKey = 1;
const toRows = (plans: { code: string; adjustment: number }[]): PlanRow[] =>
  plans.map((p) => ({ key: nextKey++, code: p.code, adjustment: String(p.adjustment) }));

function money(value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function RoomTypeBlock({
  roomType,
  fieldErrors,
}: {
  roomType: RoomTypeMapping;
  fieldErrors?: Record<string, string[]>;
}) {
  const [roomCode, setRoomCode] = useState(roomType.cmRoomCode ?? '');
  const [rows, setRows] = useState<PlanRow[]>(() => toRows(roomType.ratePlans));
  const roomErr = fieldErrors?.[`roomCode:${roomType.id}`]?.[0];
  const mappedPlans = rows.filter((r) => r.code.trim()).length;

  const update = (key: number, patch: Partial<PlanRow>) =>
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{roomType.name}</span>
        <span className="text-muted-foreground text-xs">
          base rate {money(roomType.baseRate)} / night
        </span>
        {!roomCode.trim() ? (
          <Badge variant="destructive">Not on OTAs</Badge>
        ) : mappedPlans === 0 ? (
          <Badge variant="outline">Inventory only — no rate plans</Badge>
        ) : (
          <Badge variant="secondary">
            Mapped · {mappedPlans} rate plan{mappedPlans === 1 ? '' : 's'}
          </Badge>
        )}
      </div>

      <div className="grid gap-1">
        <label className="text-muted-foreground text-xs" htmlFor={`rc-${roomType.id}`}>
          Aiosell room code
        </label>
        <Input
          id={`rc-${roomType.id}`}
          name={`roomCode:${roomType.id}`}
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value)}
          placeholder="e.g. executive"
          aria-invalid={Boolean(roomErr)}
          className="max-w-56"
        />
        {roomErr && <p className="text-destructive text-xs">{roomErr}</p>}
      </div>

      <div className="grid gap-2">
        <p className="text-muted-foreground text-xs">
          Rate plans — OTA rate = this room type&apos;s rate for the night (rate override, else
          base) + add-on. Use a negative add-on for a discount (e.g. single occupancy).
        </p>
        {rows.length === 0 && (
          <p className="text-muted-foreground text-xs italic">No rate plans yet.</p>
        )}
        {rows.map((row, i) => {
          const codeErr = fieldErrors?.[`planCode:${roomType.id}:${i}`]?.[0];
          const adjErr = fieldErrors?.[`planAdj:${roomType.id}:${i}`]?.[0];
          const adj = Number(row.adjustment || 0);
          return (
            <div key={row.key} className="flex flex-wrap items-start gap-2">
              <div className="grid gap-1">
                <Input
                  name={`planCode:${roomType.id}`}
                  value={row.code}
                  onChange={(e) => update(row.key, { code: e.target.value })}
                  placeholder="e.g. executive-d-cp"
                  aria-label="Rate plan code"
                  aria-invalid={Boolean(codeErr)}
                  className="w-52"
                />
                {codeErr && <p className="text-destructive text-xs">{codeErr}</p>}
              </div>
              <div className="grid gap-1">
                <Input
                  name={`planAdj:${roomType.id}`}
                  value={row.adjustment}
                  onChange={(e) => update(row.key, { adjustment: e.target.value })}
                  inputMode="decimal"
                  placeholder="0"
                  aria-label="Add-on"
                  aria-invalid={Boolean(adjErr)}
                  className="w-28"
                />
                {adjErr && <p className="text-destructive text-xs">{adjErr}</p>}
              </div>
              <span className="text-muted-foreground self-center text-xs">
                {Number.isFinite(adj)
                  ? `= ${money(Math.max(0, roomType.baseRate + adj))} on base-rate nights`
                  : ''}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
              >
                Remove
              </Button>
            </div>
          );
        })}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          onClick={() =>
            setRows((current) => [...current, { key: nextKey++, code: '', adjustment: '0' }])
          }
        >
          Add rate plan
        </Button>
      </div>
    </div>
  );
}

export function AiosellRoomMappingForm({ roomTypes }: { roomTypes: RoomTypeMapping[] }) {
  const [state, formAction, pending] = useActionState(saveAiosellRoomMappings, initialState);

  useEffect(() => {
    if (state?.success) toast.success('Room mapping saved — pushing to Aiosell.');
  }, [state]);

  if (roomTypes.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No room types yet — create them under Hotel PMS → Room types first.
      </p>
    );
  }

  return (
    <form action={formAction} className="grid gap-3">
      {roomTypes.map((rt) => (
        <RoomTypeBlock key={rt.id} roomType={rt} fieldErrors={state?.fieldErrors} />
      ))}
      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? 'Saving...' : 'Save mapping'}
      </Button>
    </form>
  );
}
