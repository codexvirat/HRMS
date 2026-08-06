'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { DeleteButton } from '@/components/shared/delete-button';

import { deletePrinterDevice, togglePrinterDeviceActive } from '../actions/printer-device.action';

export function PrinterDeviceRowActions({
  printerDeviceId,
  printerName,
  isActive,
}: {
  printerDeviceId: string;
  printerName: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleToggle() {
    startTransition(async () => {
      const result = await togglePrinterDeviceActive(printerDeviceId);
      if (!result.success) {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" onClick={handleToggle} disabled={pending}>
        {isActive ? 'Disable' : 'Enable'}
      </Button>
      <DeleteButton
        action={deletePrinterDevice.bind(null, printerDeviceId)}
        confirmMessage={`Remove the printer "${printerName}"?`}
      />
    </div>
  );
}
