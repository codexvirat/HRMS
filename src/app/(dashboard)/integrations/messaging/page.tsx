import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  isEmailConfigured,
  isWhatsAppConfigured,
} from '@/features/integrations/data/config-status';

export default function IntegrationsMessagingPage() {
  const whatsapp = isWhatsAppConfigured();
  const email = isEmailConfigured();

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>WhatsApp</CardTitle>
            <Badge variant={whatsapp ? 'secondary' : 'outline'}>
              {whatsapp ? 'Real (Meta WhatsApp Cloud API)' : 'Simulated'}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Set WHATSAPP_CLOUD_API_TOKEN and WHATSAPP_CLOUD_API_PHONE_NUMBER_ID to send real
              WhatsApp messages via Meta&apos;s Cloud API. Until then, CRM campaigns log a simulated
              send.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Email</CardTitle>
            <Badge variant={email ? 'secondary' : 'outline'}>
              {email ? 'Real (Resend)' : 'Simulated'}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              Set RESEND_API_KEY and RESEND_FROM_EMAIL to send real email via Resend&apos;s REST
              API. Until then, CRM campaigns log a simulated send.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Where messages are sent from</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="text-muted-foreground text-sm">
            Sending still happens from CRM Campaigns — this page only controls which provider backs
            the send. Every dispatch (real or simulated) is recorded in the Notification Log.
          </p>
          <div className="flex gap-4 text-sm">
            <Link href="/crm/campaigns" className="text-primary hover:underline">
              Go to Campaigns
            </Link>
            <Link href="/crm/notifications" className="text-primary hover:underline">
              Go to Notification Log
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
