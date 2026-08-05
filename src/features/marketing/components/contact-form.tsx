'use client';

import { useActionState, useEffect } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

import { submitContactForm, type ActionResult } from '../actions/submit-contact.action';

const initialState: ActionResult | null = null;

export function ContactForm() {
  const [state, formAction, pending] = useActionState(submitContactForm, initialState);

  useEffect(() => {
    if (state?.success) {
      toast.success("Message sent — we'll get back to you shortly.");
    }
  }, [state]);

  if (state?.success) {
    return (
      <div className="border-border rounded-lg border p-8 text-center">
        <p className="font-medium">Thanks for reaching out.</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Our team will get back to you within one business day.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-4">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" />

      <div className="grid gap-1.5">
        <Label htmlFor="contact-name">Name</Label>
        <Input id="contact-name" name="name" required />
        {state?.fieldErrors?.name && (
          <p className="text-destructive text-xs">{state.fieldErrors.name[0]}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="contact-email">Email</Label>
        <Input id="contact-email" name="email" type="email" required />
        {state?.fieldErrors?.email && (
          <p className="text-destructive text-xs">{state.fieldErrors.email[0]}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="contact-company">Company (optional)</Label>
        <Input id="contact-company" name="company" />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="contact-message">Message</Label>
        <Textarea id="contact-message" name="message" rows={5} required />
        {state?.fieldErrors?.message && (
          <p className="text-destructive text-xs">{state.fieldErrors.message[0]}</p>
        )}
      </div>

      {state?.error && <p className="text-destructive text-sm">{state.error}</p>}

      <Button type="submit" disabled={pending}>
        {pending ? 'Sending...' : 'Send message'}
      </Button>
    </form>
  );
}
