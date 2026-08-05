import type { Metadata } from 'next';

import { prisma } from '@/core/infrastructure/db/prisma';
import { AcceptInvitationCard } from '@/features/auth/components/accept-invitation-card';

export const metadata: Metadata = { title: 'Accept invitation' };

function InvitationMessage({ title, description }: { title: string; description: string }) {
  return (
    <div className="grid gap-4 text-center">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
}

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  if (!id) {
    return (
      <InvitationMessage
        title="Invitation not found"
        description="This invitation link is missing its id."
      />
    );
  }

  const invitation = await prisma.invitation.findUnique({
    where: { id },
    include: { organization: { select: { name: true } } },
  });

  if (!invitation) {
    return (
      <InvitationMessage
        title="Invitation not found"
        description="This invitation link is invalid."
      />
    );
  }

  const status =
    invitation.status === 'pending' && invitation.expiresAt < new Date()
      ? 'expired'
      : invitation.status;

  return (
    <AcceptInvitationCard
      invitationId={invitation.id}
      email={invitation.email}
      role={invitation.role ?? 'staff'}
      organizationName={invitation.organization.name}
      status={status}
    />
  );
}
