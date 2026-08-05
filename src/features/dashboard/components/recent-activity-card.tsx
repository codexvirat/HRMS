import { Activity } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

const ACTION_LABELS: Record<string, string> = {
  'user.registered': 'joined the platform',
  'user.signed_in': 'signed in',
  'organization.created': 'created the organization',
};

function relativeTime(date: Date) {
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function RecentActivityCard({ activity }: { activity: DashboardData['recentActivity'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        {activity.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activity yet"
            description="Activity will show up here."
          />
        ) : (
          <ul className="grid gap-3">
            {activity.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between text-sm">
                <span>
                  <span className="font-medium">{entry.userName ?? 'Someone'}</span>{' '}
                  <span className="text-muted-foreground">
                    {ACTION_LABELS[entry.action] ?? entry.action}
                  </span>
                </span>
                <span className="text-muted-foreground shrink-0 text-xs">
                  {relativeTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
