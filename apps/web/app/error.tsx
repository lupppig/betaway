'use client';

import { useEffect } from 'react';
import { Button } from '@/components/button';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-extrabold tracking-tight">We could not load this page</h1>
      <p className="text-muted">Betaway is not responding. Wait a moment, then try again.</p>
      <Button onClick={retry} className="mt-2 self-start">
        Try again
      </Button>
    </main>
  );
}
