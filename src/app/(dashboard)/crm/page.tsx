import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireActiveOrganizationId } from '@/core/infrastructure/auth/session';
import { getCrmOverviewStats } from '@/features/crm/data/overview';
import { getUpcomingAnniversaries, getUpcomingBirthdays } from '@/features/crm/data/customers';

export default async function CrmOverviewPage() {
  const organizationId = await requireActiveOrganizationId();

  const [stats, birthdays, anniversaries] = await Promise.all([
    getCrmOverviewStats(organizationId),
    getUpcomingBirthdays(organizationId, 30),
    getUpcomingAnniversaries(organizationId, 30),
  ]);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader>
            <CardTitle>Total customers</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{stats.totalCustomers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming birthdays</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{stats.upcomingBirthdaysCount}</p>
            <p className="text-muted-foreground mt-1 text-xs">Next 30 days</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming anniversaries</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{stats.upcomingAnniversariesCount}</p>
            <p className="text-muted-foreground mt-1 text-xs">Next 30 days</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active coupons</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{stats.activeCouponsCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Last campaign sent</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.lastCampaignSent ? (
              <>
                <p className="font-medium">{stats.lastCampaignSent.name}</p>
                <p className="text-muted-foreground mt-1 text-xs">
                  {new Date(stats.lastCampaignSent.sentAt).toLocaleDateString()}
                </p>
              </>
            ) : (
              <p className="text-muted-foreground text-sm">None yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Tier distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.tierDistribution.length === 0 ? (
              <p className="text-muted-foreground text-sm">No membership tiers configured yet.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {stats.tierDistribution.map((entry) => (
                  <li
                    key={entry.tierId ?? 'unassigned'}
                    className="flex items-center justify-between"
                  >
                    <span>{entry.tierName}</span>
                    <Badge variant="secondary">{entry.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Birthdays this month</CardTitle>
          </CardHeader>
          <CardContent>
            {birthdays.length === 0 ? (
              <p className="text-muted-foreground text-sm">None in the next 30 days.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {birthdays.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center justify-between">
                    <span>{c.name || c.phone}</span>
                    <span className="text-muted-foreground text-xs">
                      {new Date(c.date).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Anniversaries this month</CardTitle>
          </CardHeader>
          <CardContent>
            {anniversaries.length === 0 ? (
              <p className="text-muted-foreground text-sm">None in the next 30 days.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {anniversaries.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center justify-between">
                    <span>{c.name || c.phone}</span>
                    <span className="text-muted-foreground text-xs">
                      {new Date(c.date).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-muted-foreground text-sm">
        To message customers with an upcoming birthday or anniversary, create a campaign with the
        matching audience on the{' '}
        <Link href="/crm/campaigns" className="text-foreground underline underline-offset-2">
          Campaigns
        </Link>{' '}
        page and send it.
      </p>
    </div>
  );
}
