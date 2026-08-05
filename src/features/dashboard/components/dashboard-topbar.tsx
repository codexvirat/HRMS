import { ThemeToggle } from '@/components/shared/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { OrganizationSwitcher } from '@/features/auth/components/organization-switcher';

import { NotificationsMenu } from './notifications-menu';
import { UserMenu } from './user-menu';

export function DashboardTopbar() {
  return (
    <header className="flex h-14 items-center justify-between border-b px-4">
      <div className="flex items-center gap-2">
        <SidebarTrigger />
        <OrganizationSwitcher />
      </div>
      <div className="flex items-center gap-1">
        <NotificationsMenu />
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
