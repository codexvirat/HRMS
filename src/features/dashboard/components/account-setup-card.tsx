import { CheckCircle2, Circle } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EnableTwoFactorDialog } from '@/features/auth/components/enable-two-factor-dialog';

export function AccountSetupCard({
  emailVerified,
  twoFactorEnabled,
}: {
  emailVerified: boolean;
  twoFactorEnabled: boolean;
}) {
  if (emailVerified && twoFactorEnabled) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Finish setting up your account</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            {emailVerified ? (
              <CheckCircle2 className="size-4 text-emerald-500" />
            ) : (
              <Circle className="text-muted-foreground size-4" />
            )}
            Verify your email
          </span>
          {!emailVerified && (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/verify-email" />}
            >
              Verify now
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            {twoFactorEnabled ? (
              <CheckCircle2 className="size-4 text-emerald-500" />
            ) : (
              <Circle className="text-muted-foreground size-4" />
            )}
            Enable two-factor authentication
          </span>
          {!twoFactorEnabled && (
            <EnableTwoFactorDialog
              trigger={
                <Button variant="outline" size="sm">
                  Enable
                </Button>
              }
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}
