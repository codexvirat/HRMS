'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { updateOrgSettings } from '../actions/settings.action';
import type { ActionResult } from '../actions/action-result';
import type { OrgSettings } from '../schemas/org-settings.schema';

const initialState: ActionResult | null = null;

export function OrgSettingsForm({
  name,
  slug,
  settings,
  canManage,
}: {
  name: string;
  slug: string;
  settings: OrgSettings;
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateOrgSettings, initialState);

  return (
    <form action={formAction} className="grid max-w-lg gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="org-name">Organization name</Label>
        <Input id="org-name" name="name" defaultValue={name} disabled={!canManage} required />
        {state?.fieldErrors?.name && (
          <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="org-slug">Slug</Label>
        <Input id="org-slug" value={slug} disabled readOnly />
        <p className="text-muted-foreground text-xs">
          The slug is set once at organization creation and can&apos;t be changed.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="org-timezone">Timezone</Label>
          <Input
            id="org-timezone"
            name="timezone"
            placeholder="Asia/Kolkata"
            defaultValue={settings.timezone}
            disabled={!canManage}
          />
          {state?.fieldErrors?.timezone && (
            <p className="text-destructive text-xs">{state.fieldErrors.timezone[0]}</p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="org-currency">Currency</Label>
          <Input
            id="org-currency"
            name="currency"
            placeholder="USD"
            maxLength={3}
            defaultValue={settings.currency}
            disabled={!canManage}
          />
          {state?.fieldErrors?.currency && (
            <p className="text-destructive text-xs">{state.fieldErrors.currency[0]}</p>
          )}
        </div>
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
      {state?.success && <p className="text-sm text-emerald-600">Settings saved.</p>}

      {canManage ? (
        <Button type="submit" disabled={pending} className="w-fit">
          {pending ? 'Saving...' : 'Save changes'}
        </Button>
      ) : (
        <p className="text-muted-foreground text-sm">
          Only owners and admins can change organization settings.
        </p>
      )}
    </form>
  );
}
