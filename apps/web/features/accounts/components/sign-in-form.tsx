'use client';

import { signInSchema } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PasswordField } from '@/components/password-field';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { useApiForm } from '@/lib/use-api-form';
import { signIn } from '../api';
import { FormHeading } from './form-heading';
import { ResendVerification } from './resend-verification';

/** `destination` is where to go afterwards. */
export function SignInForm({ destination }: { destination: string }) {
  const router = useRouter();
  const [attemptedEmail, setAttemptedEmail] = useState('');
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: signInSchema,
    defaultValues: { email: '', password: '' },
    async onSubmit(values) {
      setAttemptedEmail(values.email);
      await signIn(values);
      router.replace(destination);
      router.refresh();
    },
  });

  return (
    <>
      <FormHeading title="Sign in" />
      <form method="post" noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice tone="error">{error.message}</Notice>}
        {error?.code === 'EMAIL_NOT_VERIFIED' && <ResendVerification email={attemptedEmail} />}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={fieldError('email')}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={fieldError('password')}
          {...register('password')}
        />
        <Button type="submit" className="mt-2 w-full" pendingLabel={isSubmitting && 'Signing in…'}>
          Sign in
        </Button>
      </form>
      <div className="mt-8 space-y-3 text-muted">
        <p>
          <TextLink href="/forgot-password">Forgot your password?</TextLink>
        </p>
        <p>
          New to Betaway? <TextLink href="/register">Create an account</TextLink>
        </p>
      </div>
    </>
  );
}
