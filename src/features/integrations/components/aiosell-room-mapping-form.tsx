'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { saveAiosellRoomMappings } from '../actions/aiosell.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function AiosellRoomMappingForm({
  roomTypes,
}: {
  roomTypes: {
    id: string;
    name: string;
    cmRoomCode: string | null;
    cmRatePlanCode: string | null;
  }[];
}) {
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
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Room type</TableHead>
            <TableHead>Aiosell room code</TableHead>
            <TableHead>Rate plan code</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {roomTypes.map((rt) => {
            const roomErr = state?.fieldErrors?.[`roomCode:${rt.id}`]?.[0];
            const planErr = state?.fieldErrors?.[`ratePlanCode:${rt.id}`]?.[0];
            return (
              <TableRow key={rt.id}>
                <TableCell className="font-medium">{rt.name}</TableCell>
                <TableCell>
                  <Input
                    name={`roomCode:${rt.id}`}
                    defaultValue={rt.cmRoomCode ?? ''}
                    placeholder="e.g. DELUXE"
                    aria-invalid={Boolean(roomErr)}
                    className="max-w-40"
                  />
                  {roomErr && <p className="text-destructive mt-1 text-xs">{roomErr}</p>}
                </TableCell>
                <TableCell>
                  <Input
                    name={`ratePlanCode:${rt.id}`}
                    defaultValue={rt.cmRatePlanCode ?? ''}
                    placeholder="e.g. EP"
                    aria-invalid={Boolean(planErr)}
                    className="max-w-32"
                  />
                  {planErr && <p className="text-destructive mt-1 text-xs">{planErr}</p>}
                </TableCell>
                <TableCell>
                  {!rt.cmRoomCode ? (
                    <Badge variant="destructive">Not on OTAs</Badge>
                  ) : !rt.cmRatePlanCode ? (
                    <Badge variant="outline">Inventory only</Badge>
                  ) : (
                    <Badge variant="secondary">Mapped</Badge>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? 'Saving...' : 'Save mapping'}
      </Button>
    </form>
  );
}
