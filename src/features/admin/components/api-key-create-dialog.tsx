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

import { createApiKey, type CreateApiKeyResult } from '../actions/api-key.action';

const initialState: CreateApiKeyResult | null = null;

export function ApiKeyCreateDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createApiKey, initialState);

  async function copyKey() {
    if (!state?.plaintextKey) return;
    await navigator.clipboard.writeText(state.plaintextKey);
    toast.success('API key copied.');
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>Create API key</Button>} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create API key</DialogTitle>
        </DialogHeader>

        {state?.success && state.plaintextKey ? (
          <div className="grid gap-4">
            <p className="text-destructive text-sm font-medium">
              Copy your key now — it won&apos;t be shown again.
            </p>
            <div className="bg-muted flex items-center justify-between gap-2 rounded-md border p-2">
              <code className="truncate text-xs">{state.plaintextKey}</code>
              <Button type="button" size="sm" variant="outline" onClick={copyKey}>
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
              <Label htmlFor="api-key-name">Name</Label>
              <Input
                id="api-key-name"
                name="name"
                placeholder="Point of sale integration"
                required
              />
              {state?.fieldErrors?.name && (
                <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
              )}
            </div>
            {state?.error && <p className="text-destructive text-sm">{state.error}</p>}
            <DialogFooter>
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? 'Creating...' : 'Create key'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
