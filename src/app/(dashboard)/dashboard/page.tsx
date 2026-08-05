import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireSession } from '@/core/infrastructure/auth/session';
import { EnableTwoFactorDialog } from '@/features/auth/components/enable-two-factor-dialog';

// Placeholder landing page for authenticated users — the real Management
// Dashboard (revenue, occupancy, reservations, etc.) is built in Phase 3.
export default async function DashboardPage() {
  const session = await requireSession();
  const { user } = session;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user.name}</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        This is a placeholder — the full Management Dashboard is built in Phase 3.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Email verification</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            {user.emailVerified ? (
              <Badge>Verified</Badge>
            ) : (
              <>
                <Badge variant="destructive">Not verified</Badge>
                <Button variant="outline" size="sm" render={<Link href="/verify-email" />}>
                  Verify now
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Two-factor authentication</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            {user.twoFactorEnabled ? (
              <Badge>Enabled</Badge>
            ) : (
              <>
                <Badge variant="secondary">Disabled</Badge>
                <EnableTwoFactorDialog
                  trigger={
                    <Button variant="outline" size="sm">
                      Enable
                    </Button>
                  }
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
