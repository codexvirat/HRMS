'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/integrations', label: 'Overview', exact: true },
  { href: '/integrations/payments', label: 'Payments' },
  { href: '/integrations/messaging', label: 'WhatsApp & Email' },
  { href: '/integrations/accounting', label: 'Accounting Export' },
  { href: '/integrations/printers', label: 'Printers' },
  { href: '/integrations/channels', label: 'Channel Manager' },
  { href: '/integrations/iot', label: 'IoT & Devices' },
];

export function IntegrationsSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              'shrink-0 border-b-2 px-3 py-3 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent',
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
