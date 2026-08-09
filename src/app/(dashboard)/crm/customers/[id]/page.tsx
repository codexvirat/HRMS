import { notFound } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { CustomerFormDialog } from '@/features/crm/components/customer-form-dialog';
import { getCustomerById } from '@/features/crm/data/customers';

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const organizationId = await requireActiveOrganizationId();
  const customer = await getCustomerById(organizationId, id);

  if (!customer) {
    notFound();
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-semibold">{customer.name || customer.phone}</h2>
          <p className="text-muted-foreground text-sm">
            {customer.phone} {customer.email ? `· ${customer.email}` : ''}
          </p>
        </div>
        <CustomerFormDialog
          customer={customer}
          trigger={<button className="text-sm underline underline-offset-2">Edit</button>}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Loyalty points</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{customer.loyaltyPoints}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Membership tier</CardTitle>
          </CardHeader>
          <CardContent>
            {customer.membershipTier ? (
              <Badge variant="secondary">{customer.membershipTier.name}</Badge>
            ) : (
              <span className="text-muted-foreground text-sm">None</span>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total spend</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">
            ${Number(customer.totalSpend).toFixed(2)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Visits</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold">{customer.visitCount}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coupon redemptions</CardTitle>
        </CardHeader>
        <CardContent>
          {customer.couponRedemptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">No coupons redeemed yet.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {customer.couponRedemptions.map((redemption) => (
                <li key={redemption.id} className="flex items-center justify-between">
                  <span>{redemption.coupon.code}</span>
                  <span className="text-muted-foreground text-xs">
                    -${Number(redemption.amountDiscounted).toFixed(2)} ·{' '}
                    {new Date(redemption.redeemedAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Loyalty point redemptions</CardTitle>
        </CardHeader>
        <CardContent>
          {customer.loyaltyRedemptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">No points redeemed yet.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {customer.loyaltyRedemptions.map((redemption) => (
                <li key={redemption.id} className="flex items-center justify-between">
                  <span>{redemption.pointsRedeemed} points</span>
                  <span className="text-muted-foreground text-xs">
                    -${Number(redemption.amountDiscounted).toFixed(2)} ·{' '}
                    {new Date(redemption.redeemedAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notification history</CardTitle>
        </CardHeader>
        <CardContent>
          {customer.notificationLogs.length === 0 ? (
            <p className="text-muted-foreground text-sm">No notifications sent yet.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {customer.notificationLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between">
                  <span>
                    {log.campaign?.name || 'Manual'}{' '}
                    <span className="text-muted-foreground">({log.channel})</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant={log.status === 'SENT' ? 'default' : 'destructive'}>
                      {log.status}
                    </Badge>
                    <span className="text-muted-foreground text-xs">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
