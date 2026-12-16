'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { signOut } from '../api';

export function SignOutButton() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle');

  async function handleClick() {
    setState('pending');
    try {
      await signOut();
      router.replace('/sign-in');
      router.refresh();
    } catch {
      setState('failed');
    }
  }

  return (
    <div className="flex items-center gap-4">
      {state === 'failed' && (
        <p role="alert" className="text-sm text-danger">
          Sign-out failed. Try again.
        </p>
      )}
      <Button
        variant="secondary"
        pendingLabel={state === 'pending' && 'Signing out…'}
        onClick={() => void handleClick()}
      >
        Sign out
      </Button>
    </div>
  );
}
