'use client';

import { useActionState, useEffect, useState } from 'react';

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
import { Textarea } from '@/components/ui/textarea';

import { createCampaign } from '../actions/campaign.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

export function CampaignFormDialog({ tiers }: { tiers: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createCampaign, initialState);
  const [audience, setAudience] = useState('ALL');

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
      setAudience('ALL');
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>New campaign</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New campaign</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="camp-name">Name</Label>
            <Input id="camp-name" name="name" placeholder="August birthday offer" required />
            {state?.fieldErrors?.name && (
              <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="camp-channel">Channel</Label>
              <Select name="channel" defaultValue="SMS">
                <SelectTrigger id="camp-channel" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SMS">SMS</SelectItem>
                  <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                  <SelectItem value="EMAIL">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="camp-audience">Audience</Label>
              <Select
                name="audience"
                value={audience}
                onValueChange={(v) => setAudience(v ?? 'ALL')}
              >
                <SelectTrigger id="camp-audience" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All customers</SelectItem>
                  <SelectItem value="BIRTHDAY_THIS_MONTH">Birthday this month</SelectItem>
                  <SelectItem value="ANNIVERSARY_THIS_MONTH">Anniversary this month</SelectItem>
                  <SelectItem value="TIER">Specific tier</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {audience === 'TIER' && (
            <div className="grid gap-1.5">
              <Label htmlFor="camp-tier">Tier</Label>
              <Select name="audienceTierId">
                <SelectTrigger id="camp-tier" className="w-full">
                  <SelectValue placeholder="Select tier" />
                </SelectTrigger>
                <SelectContent>
                  {tiers.map((tier) => (
                    <SelectItem key={tier.id} value={tier.id}>
                      {tier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {state?.fieldErrors?.audienceTierId && (
                <p className="text-destructive text-xs">{state.fieldErrors.audienceTierId[0]}</p>
              )}
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="camp-message">Message</Label>
            <Textarea id="camp-message" name="message" rows={4} required />
            {state?.fieldErrors?.message && (
              <p className="text-destructive text-xs">{state.fieldErrors.message[0]}</p>
            )}
          </div>
          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save as draft'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
