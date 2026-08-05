import { Users } from 'lucide-react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import type { DashboardData } from '../data/get-dashboard-data';
import { EmptyState } from './empty-state';

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function StaffCard({ staff }: { staff: DashboardData['staff'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Staff ({staff.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {staff.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No staff yet"
            description="Invite teammates to get started."
          />
        ) : (
          <ul className="grid gap-3">
            {staff.map((member) => (
              <li key={member.id} className="flex items-center gap-3 text-sm">
                <Avatar className="size-8">
                  <AvatarFallback>{initials(member.name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <p className="font-medium">{member.name}</p>
                  <p className="text-muted-foreground text-xs">{member.email}</p>
                </div>
                <Badge variant="secondary" className="capitalize">
                  {member.role}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
