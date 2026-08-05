'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { authClient, useSession } from '@/lib/auth-client';

export function VerifyEmailNotice() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const { data: session } = useSession();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function resend() {
    if (!session?.user.email) return;
    setPending(true);
    await authClient.sendVerificationEmail({
      email: session.user.email,
      callbackURL: '/verify-email',
    });
    setPending(false);
    setSent(true);
  }

  if (session?.user.emailVerified) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Email verified</h1>
        <p className="text-muted-foreground mt-2 text-sm">Your email address is confirmed.</p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        {error
          ? 'That verification link is invalid or expired.'
          : "We've sent a verification link to your email address."}
      </p>
      {session?.user.email && (
        <Button onClick={resend} disabled={pending || sent} className="mt-6">
          {sent ? 'Email sent' : pending ? 'Sending...' : 'Resend verification email'}
        </Button>
      )}
    </div>
  );
}
