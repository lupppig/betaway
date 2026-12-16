import type { Metadata } from 'next';
import { IncompleteLink } from '@/features/accounts/components/incomplete-link';
import { VerifyEmailForm } from '@/features/accounts/components/verify-email-form';

export const metadata: Metadata = { title: 'Confirm your email' };

export default async function VerifyEmailPage({ searchParams }: PageProps<'/verify-email'>) {
  const { token } = await searchParams;
  if (typeof token !== 'string') return <IncompleteLink href="/sign-in" action="Sign in" />;
  return <VerifyEmailForm token={token} />;
}
