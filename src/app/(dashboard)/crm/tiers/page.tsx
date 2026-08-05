import { DeleteButton } from '@/components/shared/delete-button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteMembershipTier } from '@/features/crm/actions/membership-tier.action';
import { MembershipTierFormDialog } from '@/features/crm/components/membership-tier-form-dialog';
import { getMembershipTiers } from '@/features/crm/data/membership-tiers';

export default async function MembershipTiersPage() {
  const organizationId = await requireActiveOrganizationId();
  const tiers = await getMembershipTiers(organizationId);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{tiers.length} tiers</p>
        <MembershipTierFormDialog />
      </div>

      {tiers.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No membership tiers yet. Customers won&apos;t be auto-assigned a tier until you add one.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Min points</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Customers</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tiers.map((tier) => (
              <TableRow key={tier.id}>
                <TableCell className="font-medium">{tier.name}</TableCell>
                <TableCell>{tier.minPoints}</TableCell>
                <TableCell>{Number(tier.discountPercent)}%</TableCell>
                <TableCell>{tier._count.customers}</TableCell>
                <TableCell className="flex items-center justify-end gap-2">
                  <MembershipTierFormDialog
                    tier={{
                      id: tier.id,
                      name: tier.name,
                      minPoints: tier.minPoints,
                      discountPercent: Number(tier.discountPercent),
                      sortOrder: tier.sortOrder,
                    }}
                    trigger={<button className="text-sm underline underline-offset-2">Edit</button>}
                  />
                  <DeleteButton
                    action={deleteMembershipTier.bind(null, tier.id)}
                    confirmMessage={`Delete tier "${tier.name}"?`}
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
