'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { authClient, useSession } from '@/lib/auth-client';

const UNAVAILABLE_MESSAGES: Record<string, string> = {
  expired: 'This invitation has expired. Ask an admin to send a new one.',
  accepted: 'This invitation has already been accepted.',
  cancelled: 'This invitation has been cancelled.',
  rejected: 'This invitation was declined.',
};

export function AcceptInvitationCard({
  invitationId,
  email,
  role,
  organizationName,
  status,
}: {
  invitationId: string;
  email: string;
  role: string;
  organizationName: string;
  status: string;
}) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const redirectPath = `/accept-invitation?id=${invitationId}`;

  if (status !== 'pending') {
    return (
      <div className="grid gap-4 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Invitation unavailable</h1>
        <p className="text-muted-foreground text-sm">
          {UNAVAILABLE_MESSAGES[status] ?? 'This invitation is no longer valid.'}
        </p>
        <Link href="/login" className="text-sm underline underline-offset-4">
          Go to sign in
        </Link>
      </div>
    );
  }

  if (sessionPending) {
    return <p className="text-muted-foreground text-center text-sm">Loading...</p>;
  }

  if (!session) {
    return (
      <div className="grid gap-4 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Join {organizationName}</h1>
        <p className="text-muted-foreground text-sm">
          You&apos;ve been invited to join <strong>{organizationName}</strong> as {role}. Sign in or
          create an account with <strong>{email}</strong> to accept.
        </p>
        <div className="grid gap-2">
          <Button render={<Link href={`/login?redirect=${encodeURIComponent(redirectPath)}`} />}>
            Sign in
          </Button>
          <Button
            variant="outline"
            render={<Link href={`/register?redirect=${encodeURIComponent(redirectPath)}`} />}
          >
            Create an account
          </Button>
        </div>
        <p className="text-muted-foreground text-xs">
          Creating an account starts your own trial organization — you can switch to{' '}
          {organizationName} from the organization switcher once you accept this invitation.
        </p>
      </div>
    );
  }

  if (session.user.email.toLowerCase() !== email.toLowerCase()) {
    return (
      <div className="grid gap-4 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Wrong account</h1>
        <p className="text-muted-foreground text-sm">
          This invitation was sent to <strong>{email}</strong>, but you&apos;re signed in as{' '}
          {session.user.email}. Sign out and sign back in with the invited email to accept.
        </p>
      </div>
    );
  }

  async function handleAccept() {
    setPending(true);
    setError(null);
    const result = await authClient.organization.acceptInvitation({ invitationId });
    setPending(false);
    if (result.error) {
      setError(result.error.message ?? 'Could not accept the invitation.');
      return;
    }
    router.push('/dashboard');
    router.refresh();
  }

  return (
    <div className="grid gap-4 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Join {organizationName}</h1>
      <p className="text-muted-foreground text-sm">
        Accept this invitation to join <strong>{organizationName}</strong> as {role}.
      </p>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <Button onClick={handleAccept} disabled={pending}>
        {pending ? 'Joining...' : 'Accept and join'}
      </Button>
    </div>
  );
}
