import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { PrinterDeviceFormDialog } from '@/features/integrations/components/printer-device-form-dialog';
import { PrinterDeviceRowActions } from '@/features/integrations/components/printer-device-row-actions';
import { getPrinterDevices } from '@/features/integrations/data/printer-devices';

export default async function IntegrationsPrintersPage() {
  const organizationId = await requireActiveOrganizationId();
  const printers = await getPrinterDevices(organizationId);

  return (
    <div className="grid gap-6">
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-sm">
            ESC/POS network printers (standard raw/JetDirect port 9100). Bill and KOT printing from
            the POS order screen sends real ESC/POS command bytes over TCP to the IP:port configured
            here — this cannot be verified against physical hardware in this environment, so treat a
            newly added printer as untested until you print to it.
          </p>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{printers.length} printers</p>
        <PrinterDeviceFormDialog />
      </div>

      {printers.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No printers configured yet.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {printers.map((printer) => (
              <TableRow key={printer.id}>
                <TableCell className="font-medium">{printer.name}</TableCell>
                <TableCell>{printer.type}</TableCell>
                <TableCell className="font-mono text-xs">
                  {printer.ipAddress}:{printer.port}
                </TableCell>
                <TableCell>
                  <Badge variant={printer.isActive ? 'secondary' : 'outline'}>
                    {printer.isActive ? 'Active' : 'Disabled'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <PrinterDeviceRowActions
                    printerDeviceId={printer.id}
                    printerName={printer.name}
                    isActive={printer.isActive}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
