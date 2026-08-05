import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getJournalEntries } from '@/features/finance/data/journal';

export default async function JournalPage() {
  const organizationId = await requireActiveOrganizationId();
  const entries = await getJournalEntries(organizationId, { take: 100 });

  return (
    <div className="grid gap-4">
      <p className="text-muted-foreground text-sm">{entries.length} entries (most recent 100)</p>

      {entries.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No journal entries yet. Entries are posted automatically when payments, expenses, and
          credit notes are recorded.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => {
              const total = entry.lines.reduce((sum, line) => sum + Number(line.debit), 0);
              return (
                <TableRow key={entry.id}>
                  <TableCell>{new Date(entry.entryDate).toLocaleDateString()}</TableCell>
                  <TableCell>{entry.description}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{entry.sourceType}</Badge>
                  </TableCell>
                  <TableCell>${total.toFixed(2)}</TableCell>
                  <TableCell>
                    <Link
                      href={`/finance/journal/${entry.id}`}
                      className="text-sm font-medium hover:underline"
                    >
                      View
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
