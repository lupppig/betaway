'use client';

import { emailOnlySchema } from '@betaway/contracts';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { TextLink } from '@/components/text-link';
import { useApiForm } from '@/lib/use-api-form';
import { requestPasswordReset } from '../api';
import { FormHeading } from './form-heading';

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: emailOnlySchema,
    defaultValues: { email: '' },
    async onSubmit(values) {
      await requestPasswordReset(values);
      setSentTo(values.email);
    },
  });

  if (sentTo) {
    return (
      <>
        <FormHeading title="Check your email" takeFocus>
          If <strong className="break-all text-ink">{sentTo}</strong> has an account, we sent it a
          link to set a new password. The link works for 30 minutes.
        </FormHeading>
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </>
    );
  }

  return (
    <>
      <FormHeading title="Reset your password">
        Enter your account’s email address and we will send you a link.
      </FormHeading>
      <form method="post" noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice tone="error">{error.message}</Notice>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={fieldError('email')}
          {...register('email')}
        />
        <Button type="submit" className="mt-2 w-full" pendingLabel={isSubmitting && 'Sending…'}>
          Send reset link
        </Button>
      </form>
      <p className="mt-8">
        <TextLink href="/sign-in">Back to sign in</TextLink>
      </p>
    </>
  );
}
