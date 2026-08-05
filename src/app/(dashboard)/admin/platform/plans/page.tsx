import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DeleteButton } from '@/components/shared/delete-button';
import { deletePlan } from '@/features/platform-admin/actions/plan.action';
import { PlanActiveToggle } from '@/features/platform-admin/components/plan-active-toggle';
import { PlanFormDialog } from '@/features/platform-admin/components/plan-form-dialog';
import { getAllPlans } from '@/features/platform-admin/data/plans';

export default async function PlatformPlansPage() {
  const plans = await getAllPlans();

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-sm">{plans.length} plans</p>
        <PlanFormDialog />
      </div>

      {plans.length === 0 ? (
        <p className="text-muted-foreground py-12 text-center text-sm">
          No plans yet. Create one to start assigning organizations to it.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Monthly</TableHead>
              <TableHead>Yearly</TableHead>
              <TableHead>Limits</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((plan) => (
              <TableRow key={plan.id}>
                <TableCell className="font-medium">{plan.name}</TableCell>
                <TableCell className="text-muted-foreground">{plan.slug}</TableCell>
                <TableCell>${Number(plan.priceMonthly).toFixed(2)}</TableCell>
                <TableCell>${Number(plan.priceYearly).toFixed(2)}</TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {plan.maxUsers ? `${plan.maxUsers} users` : 'Unlimited users'},{' '}
                  {plan.maxProperties ? `${plan.maxProperties} properties` : 'unlimited properties'}
                </TableCell>
                <TableCell>
                  <PlanActiveToggle planId={plan.id} isActive={plan.isActive} />
                </TableCell>
                <TableCell className="flex items-center gap-1">
                  <PlanFormDialog
                    plan={{
                      id: plan.id,
                      name: plan.name,
                      slug: plan.slug,
                      priceMonthly: Number(plan.priceMonthly),
                      priceYearly: Number(plan.priceYearly),
                      maxUsers: plan.maxUsers,
                      maxProperties: plan.maxProperties,
                      features: plan.features,
                      isActive: plan.isActive,
                    }}
                  />
                  <DeleteButton
                    action={deletePlan.bind(null, plan.id)}
                    confirmMessage={`Delete the plan "${plan.name}"?`}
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
