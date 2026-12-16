import type { Metadata } from 'next';
import { SignInForm } from '@/features/accounts/components/sign-in-form';
import { redirectIfSignedIn } from '@/features/accounts/session';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignInPage() {
  await redirectIfSignedIn();
  return <SignInForm />;
}
