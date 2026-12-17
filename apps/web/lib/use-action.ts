'use client';

import { useState } from 'react';
import { ApiError } from './api-client';

/** Runs an API call from a button, and tracks its progress and any error to show. */
export function useAction<Args extends unknown[]>(action: (...args: Args) => Promise<void>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function run(...args: Args) {
    setPending(true);
    setError(null);
    try {
      await action(...args);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught : new ApiError());
    } finally {
      setPending(false);
    }
  }

  return {
    pending,
    error,
    clearError: () => setError(null),
    run: (...args: Args) => void run(...args),
  };
}
