'use client';

import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { ApiError } from '@/lib/api-client';
import { requestVerification } from '../api';

type State = { status: 'idle' | 'sending' | 'sent' } | { status: 'failed'; message: string };

export function ResendVerification({ email }: { email: string }) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function send() {
    setState({ status: 'sending' });
    try {
      await requestVerification({ email });
      setState({ status: 'sent' });
    } catch (error) {
      const { message } = error instanceof ApiError ? error : new ApiError();
      setState({ status: 'failed', message });
    }
  }

  return (
    <div className="space-y-4">
      {state.status === 'sent' && (
        <Notice tone="success">We sent a new link. Earlier links no longer work.</Notice>
      )}
      {state.status === 'failed' && <Notice tone="error">{state.message}</Notice>}
      <Button
        variant="secondary"
        pendingLabel={state.status === 'sending' && 'Sending…'}
        onClick={() => void send()}
      >
        Send a new link
      </Button>
    </div>
  );
}
