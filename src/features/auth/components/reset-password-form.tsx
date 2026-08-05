'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

import { resetPasswordSchema, type ResetPasswordInput } from '../schemas/reset-password.schema';

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({ resolver: zodResolver(resetPasswordSchema) });

  if (!token) {
    return (
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Invalid link</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          This password reset link is missing or invalid.{' '}
          <Link href="/forgot-password" className="text-foreground font-medium hover:underline">
            Request a new one
          </Link>
          .
        </p>
      </div>
    );
  }

  async function onSubmit(values: ResetPasswordInput) {
    setFormError(null);
    setPending(true);
    const { error } = await authClient.resetPassword({
      newPassword: values.password,
      token: token!,
    });
    setPending(false);

    if (error) {
      setFormError(error.message ?? 'This link may have expired. Please request a new one.');
      return;
    }

    router.push('/login');
  }

  return (
    <div className="grid gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Set a new password</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="reset-password">New password</Label>
          <Input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            {...register('password')}
          />
          {errors.password && <p className="text-destructive text-xs">{errors.password.message}</p>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="reset-confirm-password">Confirm new password</Label>
          <Input
            id="reset-confirm-password"
            type="password"
            autoComplete="new-password"
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="text-destructive text-xs">{errors.confirmPassword.message}</p>
          )}
        </div>

        {formError && <p className="text-destructive text-sm">{formError}</p>}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? 'Resetting...' : 'Reset password'}
        </Button>
      </form>
    </div>
  );
}
