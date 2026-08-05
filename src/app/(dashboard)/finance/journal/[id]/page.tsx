import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getJournalEntryById } from '@/features/finance/data/journal';

export default async function JournalEntryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const entry = await getJournalEntryById(organizationId, id);

  if (!entry) {
    notFound();
  }

  const totalDebit = entry.lines.reduce((sum, line) => sum + Number(line.debit), 0);
  const totalCredit = entry.lines.reduce((sum, line) => sum + Number(line.credit), 0);

  return (
    <div className="grid max-w-2xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {entry.description}
            <Badge variant="secondary" className="ml-2">
              {entry.sourceType}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground text-sm">
          {new Date(entry.entryDate).toLocaleString()}
        </CardContent>
      </Card>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Account</TableHead>
            <TableHead className="text-right">Debit</TableHead>
            <TableHead className="text-right">Credit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entry.lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell>
                {line.account.name}{' '}
                <span className="text-muted-foreground text-xs">{line.account.code}</span>
              </TableCell>
              <TableCell className="text-right">
                {Number(line.debit) > 0 ? `$${Number(line.debit).toFixed(2)}` : ''}
              </TableCell>
              <TableCell className="text-right">
                {Number(line.credit) > 0 ? `$${Number(line.credit).toFixed(2)}` : ''}
              </TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell className="font-medium">Total</TableCell>
            <TableCell className="text-right font-medium">${totalDebit.toFixed(2)}</TableCell>
            <TableCell className="text-right font-medium">${totalCredit.toFixed(2)}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  );
}
