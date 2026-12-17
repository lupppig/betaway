'use client';

import { useState } from 'react';
import { Button } from '@/components/button';

interface ResignButtonProps {
  pending: boolean;
  onResign: () => void;
}

/** Asks once more, because resigning can lose a stake. */
export function ResignButton({ pending, onResign }: ResignButtonProps) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)}>
        Resign
      </Button>
    );
  }
  return (
    <div role="group" aria-label="Resign from this match?" className="flex flex-wrap gap-3">
      <Button variant="danger" autoFocus pendingLabel={pending && 'Resigning…'} onClick={onResign}>
        Confirm resignation
      </Button>
      <Button variant="secondary" onClick={() => setAsking(false)}>
        Keep playing
      </Button>
    </div>
  );
}
