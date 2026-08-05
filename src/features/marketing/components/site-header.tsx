'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Menu, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';

import { DemoBookingDialog } from './demo-booking-dialog';

const navLinks = [
  { href: '/features', label: 'Features' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/customer-stories', label: 'Customer Stories' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About' },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-background/80 sticky top-0 z-50 border-b backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          {siteConfig.name}
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:text-foreground text-sm font-medium transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground px-3 text-sm font-medium transition-colors"
          >
            Sign in
          </Link>
          <DemoBookingDialog trigger={<Button>Book a demo</Button>} />
        </div>

        <button
          type="button"
          className="p-2 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <div className={cn('border-t md:hidden', open ? 'block' : 'hidden')}>
        <nav className="flex flex-col gap-1 px-6 py-4">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-muted-foreground hover:text-foreground py-2 text-sm font-medium"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/login"
            className="text-muted-foreground hover:text-foreground py-2 text-sm font-medium"
            onClick={() => setOpen(false)}
          >
            Sign in
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <ThemeToggle />
            <DemoBookingDialog trigger={<Button className="flex-1">Book a demo</Button>} />
          </div>
        </nav>
      </div>
    </header>
  );
}
