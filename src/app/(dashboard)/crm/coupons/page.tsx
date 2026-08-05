import { DeleteButton } from '@/components/shared/delete-button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { deleteCoupon } from '@/features/crm/actions/coupon.action';
import { CouponActiveToggle } from '@/features/crm/components/coupon-active-toggle';
import { CouponFormDialog } from '@/features/crm/components/coupon-form-dialog';
import { getCouponRedemptions, getCoupons } from '@/features/crm/data/coupons';

function formatWindow(validFrom: Date | null, validTo: Date | null): string {
  if (!validFrom && !validTo) return 'Always valid';
  const from = validFrom ? new Date(validFrom).toLocaleDateString() : '...';
  const to = validTo ? new Date(validTo).toLocaleDateString() : '...';
  return `${from} – ${to}`;
}

export default async function CouponsPage() {
  const organizationId = await requireActiveOrganizationId();
  const [coupons, redemptions] = await Promise.all([
    getCoupons(organizationId),
    getCouponRedemptions(organizationId),
  ]);

  return (
    <Tabs defaultValue="coupons" className="grid gap-4">
      <div className="flex items-center justify-between">
        <TabsList>
          <TabsTrigger value="coupons">Coupons</TabsTrigger>
          <TabsTrigger value="redemptions">Redemptions</TabsTrigger>
        </TabsList>
        <CouponFormDialog />
      </div>

      <TabsContent value="coupons" className="grid gap-4">
        {coupons.length === 0 ? (
          <p className="text-muted-foreground py-12 text-center text-sm">No coupons yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Uses</TableHead>
                <TableHead>Validity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.map((coupon) => (
                <TableRow key={coupon.id}>
                  <TableCell className="font-medium">{coupon.code}</TableCell>
                  <TableCell>
                    {coupon.discountType === 'PERCENT'
                      ? `${Number(coupon.discountValue)}%`
                      : `$${Number(coupon.discountValue).toFixed(2)}`}
                  </TableCell>
                  <TableCell>
                    {coupon.usedCount}
                    {coupon.maxUses !== null ? ` / ${coupon.maxUses}` : ''}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {formatWindow(coupon.validFrom, coupon.validTo)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={coupon.isActive ? 'default' : 'secondary'}>
                      {coupon.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell className="flex items-center justify-end gap-2">
                    <CouponActiveToggle couponId={coupon.id} isActive={coupon.isActive} />
                    <DeleteButton
                      action={deleteCoupon.bind(null, coupon.id)}
                      confirmMessage={`Delete coupon "${coupon.code}"?`}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>

      <TabsContent value="redemptions" className="grid gap-4">
        {redemptions.length === 0 ? (
          <p className="text-muted-foreground py-12 text-center text-sm">
            No redemptions recorded yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Coupon</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Redeemed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {redemptions.map((redemption) => (
                <TableRow key={redemption.id}>
                  <TableCell className="font-medium">{redemption.coupon.code}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {redemption.customer?.name || redemption.customer?.phone || '—'}
                  </TableCell>
                  <TableCell>${Number(redemption.amountDiscounted).toFixed(2)}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(redemption.redeemedAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>
    </Tabs>
  );
}
