import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SubscriptionFormDialog } from '@/features/platform-admin/components/subscription-form-dialog';
import { getActivePlans } from '@/features/platform-admin/data/plans';
import {
  getAllSubscriptions,
  getOrganizationsWithoutSubscription,
} from '@/features/platform-admin/data/subscriptions';

function statusVariant(status: string): 'secondary' | 'destructive' | 'outline' {
  if (status === 'PAST_DUE' || status === 'CANCELLED') return 'destructive';
  if (status === 'TRIALING') return 'outline';
  return 'secondary';
}

export default async function PlatformSubscriptionsPage() {
  const [subscriptions, plans, unsubscribedOrgs] = await Promise.all([
    getAllSubscriptions(),
    getActivePlans(),
    getOrganizationsWithoutSubscription(),
  ]);

  const planOptions = plans.map((plan) => ({ id: plan.id, name: plan.name }));

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <p className="text-muted-foreground text-sm">{subscriptions.length} subscriptions</p>

        {subscriptions.length === 0 ? (
          <p className="text-muted-foreground py-12 text-center text-sm">
            No organization has been put on a plan yet.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Current period end</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscriptions.map((sub) => (
                <TableRow key={sub.id}>
                  <TableCell className="font-medium">{sub.organizationName}</TableCell>
                  <TableCell>{sub.planName}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(sub.status)}>{sub.status}</Badge>
                  </TableCell>
                  <TableCell>{new Date(sub.currentPeriodEnd).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <SubscriptionFormDialog
                      organizationId={sub.organizationId}
                      organizationName={sub.organizationName}
                      plans={planOptions}
                      subscription={{
                        id: sub.id,
                        planId: sub.planId,
                        status: sub.status,
                        currentPeriodEnd: sub.currentPeriodEnd,
                      }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {unsubscribedOrgs.length > 0 && (
        <div className="grid gap-4">
          <h2 className="text-lg font-medium">Not yet on a plan</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {unsubscribedOrgs.map((org) => (
                <TableRow key={org.id}>
                  <TableCell className="font-medium">{org.name}</TableCell>
                  <TableCell>
                    <SubscriptionFormDialog
                      organizationId={org.id}
                      organizationName={org.name}
                      plans={planOptions}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
