'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

import { twoFactorSchema, type TwoFactorInput } from '../schemas/two-factor.schema';

export function TwoFactorForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TwoFactorInput>({ resolver: zodResolver(twoFactorSchema) });

  async function onSubmit(values: TwoFactorInput) {
    setFormError(null);
    setPending(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code: values.code });
    setPending(false);

    if (error) {
      setFormError(error.message ?? 'Invalid code. Please try again.');
      return;
    }

    router.push('/dashboard');
  }

  return (
    <div className="grid gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Two-factor verification</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Enter the 6-digit code from your authenticator app.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="two-factor-code">Code</Label>
          <Input
            id="two-factor-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            {...register('code')}
          />
          {errors.code && <p className="text-destructive text-xs">{errors.code.message}</p>}
        </div>

        {formError && <p className="text-destructive text-sm">{formError}</p>}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? 'Verifying...' : 'Verify'}
        </Button>
      </form>
    </div>
  );
}
