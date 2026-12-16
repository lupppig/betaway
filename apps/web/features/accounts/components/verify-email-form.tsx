'use client';

import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextLink } from '@/components/text-link';
import { ApiError } from '@/lib/api-client';
import { verifyEmail } from '../api';
import { FormHeading } from './form-heading';

type State = { status: 'idle' | 'verifying' | 'verified' } | { status: 'failed'; error: ApiError };

/** Asks for a click, because email scanners open links and would use up the token. */
export function VerifyEmailForm({ token }: { token: string }) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function verify() {
    setState({ status: 'verifying' });
    try {
      await verifyEmail({ token });
      setState({ status: 'verified' });
    } catch (error) {
      setState({ status: 'failed', error: error instanceof ApiError ? error : new ApiError() });
    }
  }

  if (state.status === 'verified') {
    return (
      <>
        <FormHeading title="Email confirmed" takeFocus>
          Your account is ready.
        </FormHeading>
        <TextLink href="/sign-in">Sign in</TextLink>
      </>
    );
  }

  return (
    <>
      <FormHeading title="Confirm your email">
        This is the last step in creating your account.
      </FormHeading>
      <div className="space-y-5">
        {state.status === 'failed' && (
          <Notice tone="error">
            {state.error.message}
            {state.error.code === 'INVALID_OR_EXPIRED_LINK' &&
              ' If you already confirmed your email, sign in. Otherwise, sign in to get a new link.'}
          </Notice>
        )}
        <Button
          className="w-full"
          pendingLabel={state.status === 'verifying' && 'Confirming…'}
          onClick={() => void verify()}
        >
          Confirm email
        </Button>
        {state.status === 'failed' && (
          <p>
            <TextLink href="/sign-in">Sign in</TextLink>
          </p>
        )}
      </div>
    </>
  );
}
