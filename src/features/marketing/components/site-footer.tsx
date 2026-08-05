import Link from 'next/link';

import { siteConfig } from '@/config/site';

const footerLinks = {
  Product: [
    { href: '/features', label: 'Features' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/docs', label: 'Documentation' },
  ],
  Company: [
    { href: '/about', label: 'About' },
    { href: '/careers', label: 'Careers' },
    { href: '/customer-stories', label: 'Customer Stories' },
    { href: '/blog', label: 'Blog' },
  ],
  Support: [
    { href: '/contact', label: 'Contact' },
    { href: '/faq', label: 'FAQ' },
  ],
};

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-2 md:grid-cols-4">
        <div>
          <span className="text-lg font-semibold tracking-tight">{siteConfig.name}</span>
          <p className="text-muted-foreground mt-2 max-w-xs text-sm">{siteConfig.description}</p>
        </div>

        {Object.entries(footerLinks).map(([section, links]) => (
          <div key={section}>
            <h3 className="text-sm font-semibold">{section}</h3>
            <ul className="mt-3 space-y-2">
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t px-6 py-6">
        <p className="text-muted-foreground mx-auto max-w-6xl text-xs">
          &copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
