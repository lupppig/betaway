import type { Metadata } from 'next';
import { RegisterForm } from '@/features/accounts/components/register-form';
import { redirectIfSignedIn } from '@/features/accounts/session';

export const metadata: Metadata = { title: 'Create your account' };

export default async function RegisterPage() {
  await redirectIfSignedIn();
  return <RegisterForm verifyEmail={process.env.EMAIL_VERIFICATION !== 'off'} />;
}
