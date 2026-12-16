'use client';

import { resetPasswordSchema } from '@betaway/contracts';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { PasswordField } from '@/components/password-field';
import { TextLink } from '@/components/text-link';
import { useApiForm } from '@/lib/use-api-form';
import { resetPassword } from '../api';
import { FormHeading } from './form-heading';

export function ResetPasswordForm({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: resetPasswordSchema,
    defaultValues: { token, password: '' },
    async onSubmit(values) {
      await resetPassword(values);
      setDone(true);
    },
  });

  if (done) {
    return (
      <>
        <FormHeading title="Password changed" takeFocus>
          You were signed out on every device. Sign in with your new password.
        </FormHeading>
        <TextLink href="/sign-in">Sign in</TextLink>
      </>
    );
  }

  return (
    <>
      <FormHeading title="Choose a new password" />
      <form method="post" noValidate onSubmit={submit} className="space-y-5">
        {error && <Notice tone="error">{error.message}</Notice>}
        {error?.code === 'INVALID_OR_EXPIRED_LINK' && (
          <p>
            <TextLink href="/forgot-password">Get a new link</TextLink>
          </p>
        )}
        <PasswordField
          label="New password"
          hint="At least 12 characters."
          autoComplete="new-password"
          error={fieldError('password')}
          {...register('password')}
        />
        <Button type="submit" className="mt-2 w-full" pendingLabel={isSubmitting && 'Saving…'}>
          Save new password
        </Button>
      </form>
    </>
  );
}
