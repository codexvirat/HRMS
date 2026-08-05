import { prisma } from '@/core/infrastructure/db/prisma';
import { getPendingInvoices } from '@/features/finance/data/invoices';
import { getLowStockItems } from '@/features/inventory/data/stock-levels';

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date;
  scope: 'org' | 'personal';
}

export async function getNotifications(
  organizationId: string,
  userId: string,
  opts: { unreadOnly?: boolean } = {},
): Promise<NotificationRow[]> {
  const rows = await prisma.notification.findMany({
    where: {
      organizationId,
      OR: [{ userId: null }, { userId }],
      ...(opts.unreadOnly ? { isRead: false } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link,
    isRead: row.isRead,
    createdAt: row.createdAt,
    scope: row.userId ? 'personal' : 'org',
  }));
}

export interface SystemNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
}

/**
 * A small, live "what needs attention right now" view composed from
 * existing data helpers (inventory low-stock, finance pending invoices) —
 * NOT a persisted event pipeline. Recomputed on every page load, so it's
 * always current and never needs a "mark read" of its own; it sits above
 * the real, persisted Notification rows on the Notification Center page.
 * See the phase brief: "a composed read view is sufficient... consistent
 * with how Reports phase composed rather than reinvented."
 */
export async function getSystemNotifications(
  organizationId: string,
): Promise<SystemNotification[]> {
  const [lowStock, pendingInvoices] = await Promise.all([
    getLowStockItems(organizationId),
    getPendingInvoices(organizationId),
  ]);

  const notifications: SystemNotification[] = [];

  if (lowStock.length > 0) {
    const names = lowStock.slice(0, 5).map((item) => item.name);
    notifications.push({
      id: 'system-low-stock',
      type: 'inventory.low_stock',
      title: `${lowStock.length} item${lowStock.length === 1 ? '' : 's'} low on stock`,
      message:
        names.join(', ') +
        (lowStock.length > names.length ? `, and ${lowStock.length - names.length} more` : ''),
      link: '/inventory/items',
    });
  }

  if (pendingInvoices.length > 0) {
    const total = pendingInvoices.reduce((sum, invoice) => sum + invoice.balance, 0);
    notifications.push({
      id: 'system-pending-invoices',
      type: 'finance.pending_invoices',
      title: `${pendingInvoices.length} unpaid invoice${pendingInvoices.length === 1 ? '' : 's'}`,
      message: `$${total.toFixed(2)} outstanding across ${pendingInvoices.length} invoice${pendingInvoices.length === 1 ? '' : 's'}.`,
      link: '/finance',
    });
  }

  return notifications;
}
