'use client';

import { useActionState, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { inviteMember, type InviteMemberResult } from '../actions/member.action';

const initialState: InviteMemberResult | null = null;

export function InviteMemberDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(inviteMember, initialState);

  function handleOpenChange(next: boolean) {
    setOpen(next);
  }

  async function copyLink() {
    if (!state?.inviteLink) return;
    await navigator.clipboard.writeText(state.inviteLink);
    toast.success('Invite link copied.');
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button>Invite member</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite member</DialogTitle>
        </DialogHeader>

        {state?.success && state.inviteLink ? (
          <div className="grid gap-4">
            <p className="text-muted-foreground text-sm">
              There&apos;s no email delivery configured yet — copy this link and share it with the
              invitee. It won&apos;t be shown again after you close this dialog.
            </p>
            <div className="bg-muted flex items-center justify-between gap-2 rounded-md border p-2">
              <code className="truncate text-xs">{state.inviteLink}</code>
              <Button type="button" size="sm" variant="outline" onClick={copyLink}>
                Copy
              </Button>
            </div>
            <DialogFooter>
              <Button type="button" className="w-full" onClick={() => setOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form action={formAction} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                name="email"
                type="email"
                placeholder="teammate@example.com"
                required
              />
              {state?.fieldErrors?.email && (
                <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Select name="role" defaultValue="staff" required>
                <SelectTrigger id="invite-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
              {state?.fieldErrors?.role && (
                <p className="text-destructive text-xs">{state.fieldErrors.role[0]}</p>
              )}
            </div>
            {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? 'Sending...' : 'Send invite'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
