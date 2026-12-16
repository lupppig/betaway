'use client';

import { registerSchema } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PasswordField } from '@/components/password-field';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { useApiForm } from '@/lib/use-api-form';
import { register as registerAccount, signIn } from '../api';
import { FormHeading } from './form-heading';
import { ResendVerification } from './resend-verification';

/** Without email verification, which only local development allows, it signs in at once. */
export function RegisterForm({ verifyEmail }: { verifyEmail: boolean }) {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: registerSchema,
    defaultValues: { email: '', username: '', password: '' },
    async onSubmit(values) {
      await registerAccount(values);
      if (verifyEmail) {
        setSentTo(values.email);
        return;
      }
      await signIn({ email: values.email, password: values.password });
      router.replace('/home');
      router.refresh();
    },
  });

  if (sentTo) {
    return (
      <>
        <FormHeading title="Check your email" takeFocus>
          We sent a message to <strong className="break-all text-ink">{sentTo}</strong>. Open the
          link in it to finish creating your account.
        </FormHeading>
        <ResendVerification email={sentTo} />
      </>
    );
  }

  return (
    <>
      <FormHeading title="Create your account" />
      <form method="post" noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice tone="error">{error.message}</Notice>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={fieldError('email')}
          {...register('email')}
        />
        <TextField
          label="Username"
          hint="Other players see this. Letters, numbers and underscores."
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={fieldError('username')}
          {...register('username')}
        />
        <PasswordField
          label="Password"
          hint="At least 12 characters."
          autoComplete="new-password"
          error={fieldError('password')}
          {...register('password')}
        />
        <Button
          type="submit"
          className="mt-2 w-full"
          pendingLabel={isSubmitting && 'Creating account…'}
        >
          Create account
        </Button>
      </form>
      <p className="mt-8 text-muted">
        Already have an account? <TextLink href="/sign-in">Sign in</TextLink>
      </p>
    </>
  );
}
