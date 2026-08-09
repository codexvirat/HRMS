import type { Metadata } from 'next';
import Link from 'next/link';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/features/marketing/components/page-header';

export const metadata: Metadata = {
  title: 'Documentation',
  description: 'Guides and references for the platform.',
};

const docSections: { title: string; description: string; href?: string }[] = [
  {
    title: 'Getting Started',
    description: 'Set up your organization, invite your team, and configure your first property.',
  },
  {
    title: 'Hotel PMS',
    description: 'Reservations, check-in/out, housekeeping, and room management.',
  },
  {
    title: 'Restaurant POS',
    description: 'Table management, KOT/KDS, and order flows.',
  },
  {
    title: 'Inventory & Finance',
    description: 'Stock, purchasing, recipes, and GST-ready invoicing.',
  },
  {
    title: 'API Reference',
    description: 'Integrate with the platform using our REST API.',
    href: '/docs/api',
  },
  {
    title: 'Admin & Security',
    description: 'Roles, permissions, audit logs, and organization settings.',
  },
];

export default function DocsPage() {
  return (
    <>
      <PageHeader
        title="Documentation"
        description="Guides for setting up and running your properties on the platform."
      />
      <div className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {docSections.map((section) =>
            section.href ? (
              <Link key={section.title} href={section.href}>
                <Card className="hover:border-primary/50 h-full transition-colors">
                  <CardHeader>
                    <CardTitle>{section.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">{section.description}</p>
                  </CardContent>
                </Card>
              </Link>
            ) : (
              <Card key={section.title}>
                <CardHeader>
                  <CardTitle>{section.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-sm">{section.description}</p>
                  <p className="text-muted-foreground mt-4 text-xs">Coming soon</p>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      </div>
    </>
  );
}
