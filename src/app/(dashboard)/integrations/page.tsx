import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getIntegrationStatusSummary } from '@/features/integrations/data/config-status';

function StatusBadge({ configured }: { configured: boolean }) {
  return (
    <Badge variant={configured ? 'secondary' : 'outline'}>
      {configured ? 'Configured' : 'Not configured'}
    </Badge>
  );
}

export default function IntegrationsOverviewPage() {
  const status = getIntegrationStatusSummary();

  const categories = [
    {
      title: 'Payments',
      description: 'Stripe & Razorpay hosted checkout for PMS invoices.',
      href: '/integrations/payments',
      configured: status.stripe || status.razorpay,
      detail: `Stripe ${status.stripe ? 'configured' : 'not configured'} · Razorpay ${
        status.razorpay ? 'configured' : 'not configured'
      }`,
    },
    {
      title: 'WhatsApp & Email',
      description: 'Real delivery backing for CRM campaigns.',
      href: '/integrations/messaging',
      configured: status.whatsapp || status.email,
      detail: `WhatsApp ${status.whatsapp ? 'configured' : 'not configured'} · Email ${
        status.email ? 'configured' : 'not configured'
      }`,
    },
    {
      title: 'Accounting Export',
      description: 'Tally XML export from the Finance ledger.',
      href: '/integrations/accounting',
      configured: status.tally,
      detail: 'Tally: always available · Zoho Books: requires OAuth setup',
    },
    {
      title: 'Printers',
      description: 'ESC/POS receipt & kitchen ticket printers.',
      href: '/integrations/printers',
      configured: true,
      detail: 'Configure network printers below — cannot be verified without physical hardware.',
    },
    {
      title: 'Channel Manager',
      description: 'OTA connections (Booking.com, Airbnb, Expedia, Agoda, Goibibo).',
      href: '/integrations/channels',
      configured: true,
      detail: 'Every channel except Manual requires a partner API application.',
    },
    {
      title: 'IoT & Devices',
      description: 'Inbound webhook for biometric readers, door locks, and similar gateways.',
      href: '/integrations/iot',
      configured: true,
      detail: 'Authenticated with the same API keys issued under Admin.',
    },
    {
      title: 'File storage (S3)',
      description: 'Receipt uploads on Finance expenses, stored in your own S3-compatible bucket.',
      href: '/finance/expenses',
      configured: status.s3,
      detail: status.s3
        ? 'Configured — receipt uploads are enabled on expenses.'
        : 'Not configured — set S3_ENDPOINT/S3_REGION/S3_BUCKET/credentials to enable receipt uploads.',
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((category) => (
        <Link key={category.href} href={category.href}>
          <Card className="hover:border-primary/50 h-full transition-colors">
            <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
              <CardTitle>{category.title}</CardTitle>
              <StatusBadge configured={category.configured} />
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">{category.description}</p>
              <p className="text-muted-foreground mt-2 text-xs">{category.detail}</p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
