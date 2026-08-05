import Link from 'next/link';

import { ThemeToggle } from '@/components/shared/theme-toggle';
import { OrganizationSwitcher } from '@/features/auth/components/organization-switcher';
import { SignOutButton } from '@/features/auth/components/sign-out-button';
import { siteConfig } from '@/config/site';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="text-lg font-semibold tracking-tight">
            {siteConfig.name}
          </Link>
          <OrganizationSwitcher />
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
