import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DeleteButton } from '@/components/shared/delete-button';
import { requireActiveOrganizationId, requireSession } from '@/core/infrastructure/auth/session';
import { cancelInvitation, removeMember } from '@/features/admin/actions/member.action';
import { InviteMemberDialog } from '@/features/admin/components/invite-member-dialog';
import { MemberRoleSelect } from '@/features/admin/components/member-role-select';
import { getOrgMembers, getPendingInvitations } from '@/features/admin/data/members';

export default async function MembersPage() {
  const organizationId = await requireActiveOrganizationId();
  const session = await requireSession();
  const [members, invitations] = await Promise.all([
    getOrgMembers(organizationId),
    getPendingInvitations(organizationId),
  ]);

  return (
    <div className="grid gap-8">
      <div className="grid gap-4">
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">{members.length} members</p>
          <InviteMemberDialog />
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">{member.name}</TableCell>
                <TableCell>{member.email}</TableCell>
                <TableCell>
                  <MemberRoleSelect memberId={member.id} role={member.role} />
                </TableCell>
                <TableCell>{new Date(member.joinedAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  {member.userId !== session.user.id && (
                    <DeleteButton
                      action={removeMember.bind(null, member.id)}
                      confirmMessage={`Remove ${member.name} from this organization?`}
                      label="Remove"
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {invitations.length > 0 && (
        <div className="grid gap-4">
          <h2 className="text-lg font-medium">Pending invitations</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((invitation) => (
                <TableRow key={invitation.id}>
                  <TableCell>{invitation.email}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{invitation.role}</Badge>
                  </TableCell>
                  <TableCell>{new Date(invitation.expiresAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <DeleteButton
                      action={cancelInvitation.bind(null, invitation.id)}
                      confirmMessage={`Cancel the invitation to ${invitation.email}?`}
                      label="Cancel"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
