'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

import {
  registerSchema,
  slugifyOrganizationName,
  type RegisterInput,
} from '../schemas/register.schema';

export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterInput) {
    setFormError(null);
    setPending(true);

    const signUpResult = await authClient.signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });

    if (signUpResult.error) {
      setPending(false);
      setFormError(signUpResult.error.message ?? 'Unable to create your account.');
      return;
    }

    const orgResult = await authClient.organization.create({
      name: values.organizationName,
      slug: slugifyOrganizationName(values.organizationName),
    });

    if (orgResult.error || !orgResult.data) {
      setPending(false);
      setFormError(
        orgResult.error?.message ??
          'Account created, but we could not set up your organization. Please contact support.',
      );
      return;
    }

    await authClient.organization.setActive({ organizationId: orgResult.data.id });

    setPending(false);
    router.push('/dashboard');
  }

  return (
    <div className="grid gap-6">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="text-muted-foreground mt-1 text-sm">Start your free trial</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="register-name">Your name</Label>
          <Input id="register-name" autoComplete="name" {...register('name')} />
          {errors.name && <p className="text-destructive text-xs">{errors.name.message}</p>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="register-org">Business name</Label>
          <Input
            id="register-org"
            placeholder="e.g. Coastal Hospitality Group"
            {...register('organizationName')}
          />
          {errors.organizationName && (
            <p className="text-destructive text-xs">{errors.organizationName.message}</p>
          )}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="register-email">Email</Label>
          <Input id="register-email" type="email" autoComplete="email" {...register('email')} />
          {errors.email && <p className="text-destructive text-xs">{errors.email.message}</p>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="register-password">Password</Label>
          <Input
            id="register-password"
            type="password"
            autoComplete="new-password"
            {...register('password')}
          />
          {errors.password && <p className="text-destructive text-xs">{errors.password.message}</p>}
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="register-confirm-password">Confirm password</Label>
          <Input
            id="register-confirm-password"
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
          {pending ? 'Creating account...' : 'Create account'}
        </Button>
      </form>

      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{' '}
        <Link href="/login" className="text-foreground font-medium hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
