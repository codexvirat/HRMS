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

import { printOrderDocument } from '../actions/print.action';

export interface PrinterOption {
  id: string;
  name: string;
}

/**
 * Additive "Print Bill" / "Print KOT" controls for the POS order screen.
 * Each button sends real ESC/POS command bytes to the selected
 * PrinterDevice over TCP — see actions/escpos.ts and print.action.ts — but
 * nothing here can be verified against physical hardware in this
 * environment, so failures (unreachable printer, connection refused) are
 * surfaced as a toast rather than assumed away.
 */
export function PrintOrderButtons({
  orderId,
  receiptPrinters,
  kitchenPrinters,
}: {
  orderId: string;
  receiptPrinters: PrinterOption[];
  kitchenPrinters: PrinterOption[];
}) {
  const [receiptPrinterId, setReceiptPrinterId] = useState(receiptPrinters[0]?.id ?? '');
  const [kitchenPrinterId, setKitchenPrinterId] = useState(kitchenPrinters[0]?.id ?? '');
  const [pending, startTransition] = useTransition();

  function handlePrint(printerId: string, kind: 'RECEIPT' | 'KOT') {
    if (!printerId) return;
    startTransition(async () => {
      const result = await printOrderDocument(orderId, printerId, kind);
      if (!result.success) {
        toast.error(result.error ?? 'Print failed.');
        return;
      }
      toast.success(kind === 'RECEIPT' ? 'Bill sent to printer.' : 'KOT sent to printer.');
    });
  }

  if (receiptPrinters.length === 0 && kitchenPrinters.length === 0) {
    return (
      <p className="text-muted-foreground text-xs">
        No printers configured — add one under Integrations &gt; Printers.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {receiptPrinters.length > 0 && (
        <div className="flex items-center gap-2">
          <Select
            value={receiptPrinterId}
            onValueChange={(value) => setReceiptPrinterId(value ?? '')}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Receipt printer" />
            </SelectTrigger>
            <SelectContent>
              {receiptPrinters.map((printer) => (
                <SelectItem key={printer.id} value={printer.id}>
                  {printer.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || !receiptPrinterId}
            onClick={() => handlePrint(receiptPrinterId, 'RECEIPT')}
          >
            Print bill
          </Button>
        </div>
      )}
      {kitchenPrinters.length > 0 && (
        <div className="flex items-center gap-2">
          <Select
            value={kitchenPrinterId}
            onValueChange={(value) => setKitchenPrinterId(value ?? '')}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Kitchen printer" />
            </SelectTrigger>
            <SelectContent>
              {kitchenPrinters.map((printer) => (
                <SelectItem key={printer.id} value={printer.id}>
                  {printer.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending || !kitchenPrinterId}
            onClick={() => handlePrint(kitchenPrinterId, 'KOT')}
          >
            Print KOT
          </Button>
        </div>
      )}
    </div>
  );
}
