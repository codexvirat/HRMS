'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/finance', label: 'Overview' },
  { href: '/finance/accounts', label: 'Chart of Accounts' },
  { href: '/finance/journal', label: 'Journal' },
  { href: '/finance/ledger', label: 'Ledger' },
  { href: '/finance/cash-book', label: 'Cash Book' },
  { href: '/finance/bank-accounts', label: 'Bank Accounts' },
  { href: '/finance/expenses', label: 'Expenses' },
  { href: '/finance/credit-notes', label: 'Credit Notes' },
  { href: '/finance/tax-rates', label: 'Tax Rates' },
  { href: '/finance/reports/pnl', label: 'P&L' },
  { href: '/finance/reports/gst', label: 'GST' },
];

export function FinanceSubnav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto border-b px-6">
      {links.map((link) => {
        const isActive =
          link.href === '/finance' ? pathname === link.href : pathname.startsWith(link.href);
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
