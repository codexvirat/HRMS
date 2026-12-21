'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import type { KotStation, KotPrinter } from '../data/kot';
import type { PrintSettings } from '../offline/billing-store';
import { bridgeHealth } from '../offline/print-bridge-client';

/** Per-counter printing setup: print bridge address, auto-KOT, silent bills. */
export function BillingPrintSettingsDialog({
  settings,
  stations,
  receiptPrinter,
  onSave,
  onClose,
}: {
  settings: PrintSettings;
  stations: KotStation[];
  receiptPrinter: KotPrinter | null;
  onSave: (settings: PrintSettings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  const [testing, setTesting] = useState(false);

  async function test() {
    setTesting(true);
    const result = await bridgeHealth(draft.bridgeUrl);
    setTesting(false);
    if (result.ok) toast.success('Print bridge is running.');
    else toast.error(result.error ?? 'Print bridge not reachable.');
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Printing on this counter</DialogTitle>
        </DialogHeader>
        <label className="grid gap-1 text-sm">
          Print bridge address
          <div className="flex gap-2">
            <Input
              value={draft.bridgeUrl}
              onChange={(e) => setDraft({ ...draft, bridgeUrl: e.target.value.trim() })}
              placeholder="http://127.0.0.1:9123 (empty = off)"
              aria-label="Print bridge address"
            />
            <Button type="button" variant="outline" onClick={() => void test()} disabled={testing}>
              Test bridge
            </Button>
          </div>
          <span className="text-muted-foreground text-xs">
            Run tools/print-bridge on this computer to print KOTs and bills straight to network
            printers, without a dialog and without internet. Without it, everything prints through
            the browser&apos;s print dialog.
          </span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.autoKot}
            onChange={(e) => setDraft({ ...draft, autoKot: e.target.checked })}
          />
          Print KOT automatically when a bill is saved (items not sent yet)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.silentReceipt}
            onChange={(e) => setDraft({ ...draft, silentReceipt: e.target.checked })}
          />
          Print bills on the receipt printer through the bridge (no dialog)
        </label>
        <div className="text-muted-foreground grid gap-1 rounded-md border p-2 text-xs">
          <p className="text-foreground font-medium">Routing</p>
          {stations.length === 0 && (
            <p>No KOT stations yet — all KOTs go to &quot;Kitchen&quot;.</p>
          )}
          {stations.map((s) => (
            <p key={s.id}>
              {s.name} →{' '}
              {s.printer ? `${s.printer.name} (${s.printer.ipAddress})` : 'browser print'}
            </p>
          ))}
          <p>
            Bills →{' '}
            {receiptPrinter
              ? `${receiptPrinter.name} (${receiptPrinter.ipAddress})`
              : 'browser print'}
          </p>
        </div>
        <DialogFooter>
          <Button className="w-full" onClick={() => onSave(draft)}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
