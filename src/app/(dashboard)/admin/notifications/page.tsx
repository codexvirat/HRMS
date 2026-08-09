import { AlertTriangle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import {
  MarkAllReadButton,
  MarkReadButton,
  SendAlertEmailButton,
} from '@/features/admin/components/notification-actions';
import { getNotifications, getSystemNotifications } from '@/features/admin/data/notifications';
import { parseNotificationFilter } from '@/features/admin/schemas/notification-filter.schema';
import { isEmailConfigured } from '@/features/integrations/data/config-status';

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ unreadOnly?: string }>;
}) {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();
  const params = await searchParams;
  const filter = parseNotificationFilter(params.unreadOnly);

  const [systemNotifications, notifications] = await Promise.all([
    getSystemNotifications(organizationId),
    getNotifications(organizationId, session.user.id, filter),
  ]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="grid gap-8">
      {systemNotifications.length > 0 && (
        <div className="grid gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Needs attention</h2>
            {isEmailConfigured() && <SendAlertEmailButton />}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {systemNotifications.map((notification) => (
              <Card key={notification.id}>
                <CardContent className="flex gap-3 pt-6">
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-500" />
                  <div className="grid gap-1">
                    <p className="text-sm font-medium">{notification.title}</p>
                    <p className="text-muted-foreground text-sm">{notification.message}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {isEmailConfigured() ? (
            <p className="text-muted-foreground text-xs">
              To send these automatically on a schedule, have an external scheduler (e.g. a daily
              cron job) call <code>POST /api/v1/alerts/dispatch</code> with an API key from Admin →
              API Keys.
            </p>
          ) : (
            <p className="text-muted-foreground text-xs">
              Email isn&apos;t configured — see Integrations to enable alert emails.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-4">
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">
            {notifications.length} notifications, {unreadCount} unread
          </p>
          <div className="flex items-center gap-2">
            <a
              href="?unreadOnly=true"
              className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
            >
              Unread only
            </a>
            <a
              href="?"
              className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
            >
              Show all
            </a>
            {unreadCount > 0 && <MarkAllReadButton />}
          </div>
        </div>

        {notifications.length === 0 ? (
          <p className="text-muted-foreground py-12 text-center text-sm">
            {filter.unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
          </p>
        ) : (
          <div className="grid gap-2">
            {notifications.map((notification) => (
              <Card key={notification.id} className={notification.isRead ? 'opacity-70' : ''}>
                <CardContent className="flex items-center justify-between gap-4 pt-6">
                  <div className="grid gap-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{notification.title}</p>
                      {!notification.isRead && <Badge>New</Badge>}
                      {notification.scope === 'personal' && (
                        <Badge variant="outline">Personal</Badge>
                      )}
                    </div>
                    <p className="text-muted-foreground text-sm">{notification.message}</p>
                    <p className="text-muted-foreground text-xs">
                      {new Date(notification.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!notification.isRead && <MarkReadButton notificationId={notification.id} />}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
