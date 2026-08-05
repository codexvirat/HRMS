import Link from 'next/link';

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
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { CustomerFormDialog } from '@/features/crm/components/customer-form-dialog';
import { getCustomers } from '@/features/crm/data/customers';

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const { search } = await searchParams;
  const organizationId = await requireActiveOrganizationId();
  const customers = await getCustomers(organizationId, { search });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form className="flex gap-2" method="get">
          <Input
            name="search"
            placeholder="Search by name or phone"
            defaultValue={search}
            className="w-64"
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        <CustomerFormDialog />
      </div>

      <p className="text-muted-foreground text-sm">{customers.length} customers</p>

      {customers.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">No customers yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Tier</TableHead>
              <TableHead>Points</TableHead>
              <TableHead>Total spend</TableHead>
              <TableHead>Visits</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((customer) => (
              <TableRow key={customer.id}>
                <TableCell className="font-medium">
                  <Link href={`/crm/customers/${customer.id}`} className="hover:underline">
                    {customer.name || '—'}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">{customer.phone}</TableCell>
                <TableCell>
                  {customer.membershipTier ? (
                    <Badge variant="secondary">{customer.membershipTier.name}</Badge>
                  ) : (
                    '—'
                  )}
                </TableCell>
                <TableCell>{customer.loyaltyPoints}</TableCell>
                <TableCell>${Number(customer.totalSpend).toFixed(2)}</TableCell>
                <TableCell>{customer.visitCount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
