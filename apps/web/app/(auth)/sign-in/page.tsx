import type { Metadata } from 'next';
import { SignInForm } from '@/features/accounts/components/sign-in-form';
import { redirectIfSignedIn } from '@/features/accounts/session';
import { safePath } from '@/lib/safe-path';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const destination = safePath((await searchParams).next) ?? '/home';
  await redirectIfSignedIn(destination);
  return <SignInForm destination={destination} />;
}
