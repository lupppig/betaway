import type { Metadata } from 'next';
import { IncompleteLink } from '@/features/accounts/components/incomplete-link';
import { ResetPasswordForm } from '@/features/accounts/components/reset-password-form';

export const metadata: Metadata = { title: 'Choose a new password' };

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;
  if (typeof token !== 'string') {
    return <IncompleteLink href="/forgot-password" action="Get a new link" />;
  }
  return <ResetPasswordForm token={token} />;
}
