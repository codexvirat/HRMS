'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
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

import { generateAiosellWebhookUrl, saveAiosellSettings } from '../actions/aiosell.action';
import type { ActionResult } from '../actions/action-result';

const initialState: ActionResult | null = null;

function FieldError({ errors }: { errors?: string[] }) {
  return errors?.[0] ? <p className="text-destructive text-xs">{errors[0]}</p> : null;
}

export function AiosellSetupDialog({
  hotelCode,
  partnerSlug,
  baseUrl,
  username,
  hasPassword,
  verifyWebhookAuth,
  maskedWebhookUrl,
}: {
  hotelCode: string;
  partnerSlug: string;
  baseUrl: string;
  username: string;
  hasPassword: boolean;
  verifyWebhookAuth: boolean;
  maskedWebhookUrl: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(saveAiosellSettings, initialState);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [generating, startGenerating] = useTransition();

  useEffect(() => {
    if (state?.success) toast.success('Aiosell settings saved.');
  }, [state]);

  function handleGenerate() {
    if (
      maskedWebhookUrl &&
      !window.confirm(
        'Generate a new webhook URL? The current one stops working immediately — you must give Aiosell the new URL.',
      )
    ) {
      return;
    }
    startGenerating(async () => {
      const result = await generateAiosellWebhookUrl();
      if (result.success && result.webhookUrl) {
        setWebhookUrl(result.webhookUrl);
      } else {
        toast.error(result.error ?? 'Something went wrong.');
      }
    });
  }

  async function handleCopy() {
    if (!webhookUrl) return;
    try {
      await navigator.clipboard.writeText(webhookUrl);
      toast.success('Webhook URL copied.');
    } catch {
      toast.error('Copy failed — select the URL and copy it manually.');
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setWebhookUrl(null); // the full URL is shown once only
      }}
    >
      <DialogTrigger render={<Button variant="outline">Configure</Button>} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Aiosell channel manager</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="aiosell-hotel-code">Hotel code</Label>
            <Input
              id="aiosell-hotel-code"
              name="hotelCode"
              defaultValue={hotelCode}
              placeholder="sandbox-pms"
              required
            />
            <FieldError errors={state?.fieldErrors?.hotelCode} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="aiosell-partner-slug">Partner slug</Label>
            <Input
              id="aiosell-partner-slug"
              name="partnerSlug"
              defaultValue={partnerSlug}
              placeholder="Assigned by Aiosell (sandbox: sample-pms)"
              required
            />
            <FieldError errors={state?.fieldErrors?.partnerSlug} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="aiosell-base-url">Base URL</Label>
            <Input id="aiosell-base-url" name="baseUrl" defaultValue={baseUrl} />
            <FieldError errors={state?.fieldErrors?.baseUrl} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="aiosell-username">API username</Label>
              <Input
                id="aiosell-username"
                name="username"
                defaultValue={username}
                autoComplete="off"
                required
              />
              <FieldError errors={state?.fieldErrors?.username} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="aiosell-password">API password</Label>
              <Input
                id="aiosell-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={hasPassword ? '•••••••• (saved)' : ''}
                required={!hasPassword}
              />
              <FieldError errors={state?.fieldErrors?.password} />
            </div>
          </div>
          <p className="text-muted-foreground -mt-2 text-xs">
            Issued by Aiosell. Leave the password blank to keep the saved one.
          </p>

          <div className="grid gap-1.5 rounded-lg border p-3">
            <Label>Reservation webhook URL (give this to Aiosell)</Label>
            {webhookUrl ? (
              <>
                <div className="flex gap-2">
                  <Input readOnly value={webhookUrl} onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="outline" onClick={handleCopy}>
                    Copy
                  </Button>
                </div>
                <p className="text-muted-foreground text-xs">
                  Shown once. Treat it like a password — anyone with it can send bookings.
                </p>
              </>
            ) : (
              <p className="text-muted-foreground font-mono text-xs break-all">
                {maskedWebhookUrl ?? 'Not generated yet.'}
              </p>
            )}
            <label className="text-muted-foreground flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                name="verifyWebhookAuth"
                defaultChecked={verifyWebhookAuth}
                className="mt-0.5"
              />
              <span>
                Also require Aiosell&apos;s Basic auth header (same username/password) on incoming
                bookings. Turn on only after a sandbox booking confirms Aiosell sends these
                credentials — otherwise real bookings would be rejected.
              </span>
            </label>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleGenerate}
              disabled={generating}
              className="justify-self-start"
            >
              {generating
                ? 'Generating...'
                : maskedWebhookUrl
                  ? 'Generate new webhook URL'
                  : 'Generate webhook URL'}
            </Button>
          </div>

          {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
