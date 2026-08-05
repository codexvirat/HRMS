import type { Metadata } from 'next';

import { TwoFactorForm } from '@/features/auth/components/two-factor-form';

export const metadata: Metadata = { title: 'Two-factor verification' };

export default function TwoFactorPage() {
  return <TwoFactorForm />;
}
