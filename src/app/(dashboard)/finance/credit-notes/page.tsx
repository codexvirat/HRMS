import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { CreditNoteFormDialog } from '@/features/finance/components/credit-note-form-dialog';
import { getCreditNotes } from '@/features/finance/data/credit-notes';
import { getInvoicesForCreditNote } from '@/features/finance/data/invoices';
import { getPosOrdersForCreditNote } from '@/features/finance/data/pos-orders';

export default async function CreditNotesPage() {
  const organizationId = await requireActiveOrganizationId();
  const [creditNotes, invoices, posOrders] = await Promise.all([
    getCreditNotes(organizationId),
    getInvoicesForCreditNote(organizationId),
    getPosOrdersForCreditNote(organizationId),
  ]);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{creditNotes.length} credit notes</p>
        <CreditNoteFormDialog
          invoices={invoices}
          posOrders={posOrders.map((order) => ({
            id: order.id,
            label: `${order.type} · ${new Date(order.createdAt).toLocaleDateString()}`,
          }))}
        />
      </div>

      {creditNotes.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No credit notes yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Applied to</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {creditNotes.map((creditNote) => (
              <TableRow key={creditNote.id}>
                <TableCell>{creditNote.creditNoteNumber}</TableCell>
                <TableCell>
                  {creditNote.invoice
                    ? `Invoice ${creditNote.invoice.invoiceNumber}`
                    : creditNote.posOrder
                      ? `POS order (${creditNote.posOrder.type})`
                      : '—'}
                </TableCell>
                <TableCell>{creditNote.reason}</TableCell>
                <TableCell>{new Date(creditNote.createdAt).toLocaleDateString()}</TableCell>
                <TableCell className="text-right">
                  ${Number(creditNote.amount).toFixed(2)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
