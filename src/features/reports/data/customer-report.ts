// Composes CRM's own overview stats and adds the two aggregations that
// don't exist anywhere yet: a top-N-by-spend ranking and a new-customers
// bucketing over time (pure bucketing math lives in customer-math.ts).
//
// Note on "top customers by spend": Customer.totalSpend (see
// prisma/schema.prisma) is a running lifetime total incremented in place by
// upsertCustomerFromContact() — there is no per-transaction, timestamped
// spend ledger to slice by an arbitrary date range. So this ranks by
// lifetime total spend, not spend-within-range; the UI labels it as such
// rather than silently implying a range-scoped number the data can't back.

import { prisma } from '@/core/infrastructure/db/prisma';
import { getCrmOverviewStats, type CrmOverviewStats } from '@/features/crm/data/overview';

import type { DateRange } from '../lib/date-range';
import { bucketDatesByPeriod, type PeriodCount } from './customer-math';

export interface TopCustomer {
  id: string;
  name: string | null;
  phone: string;
  totalSpend: number;
  visitCount: number;
  tierName: string | null;
}

export async function getTopCustomersBySpend(
  organizationId: string,
  take = 10,
): Promise<TopCustomer[]> {
  const customers = await prisma.customer.findMany({
    where: { organizationId, totalSpend: { gt: 0 } },
    orderBy: { totalSpend: 'desc' },
    take,
    include: { membershipTier: { select: { name: true } } },
  });

  return customers.map((customer) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    totalSpend: Number(customer.totalSpend),
    visitCount: customer.visitCount,
    tierName: customer.membershipTier?.name ?? null,
  }));
}

export interface CustomerReport {
  overview: CrmOverviewStats;
  topCustomers: TopCustomer[];
  newCustomersOverTime: PeriodCount[];
}

export async function getCustomerReport(
  organizationId: string,
  dateRange: DateRange,
): Promise<CustomerReport> {
  const [overview, topCustomers, newCustomers] = await Promise.all([
    getCrmOverviewStats(organizationId),
    getTopCustomersBySpend(organizationId),
    prisma.customer.findMany({
      where: { organizationId, createdAt: { gte: dateRange.from, lt: dateRange.to } },
      select: { createdAt: true },
    }),
  ]);

  return {
    overview,
    topCustomers,
    newCustomersOverTime: bucketDatesByPeriod(
      newCustomers.map((c) => c.createdAt),
      'week',
    ),
  };
}
