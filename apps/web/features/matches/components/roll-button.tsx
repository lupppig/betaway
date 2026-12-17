'use client';

import { DicePair } from './dice-pair';

interface RollButtonProps {
  /** The player has already rolled in this round. */
  locked: boolean;
  pending: boolean;
  onRoll: () => void;
}

export function RollButton({ locked, pending, onRoll }: RollButtonProps) {
  const unavailable = locked || pending;
  return (
    <button
      type="button"
      aria-disabled={unavailable}
      onClick={() => !unavailable && onRoll()}
      className={`press flex min-h-32 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-md text-lg font-semibold aria-disabled:cursor-default ${
        locked
          ? 'bg-surface-raised text-muted [--symbol-detail:var(--color-surface-raised)]'
          : 'bg-lime text-ground [--symbol-detail:var(--color-lime)] hover:bg-lime-bright'
      }`}
    >
      {!locked && <DicePair dice={[6, 5]} className="h-14" />}
      {locked ? 'Dice rolled' : pending ? 'Rolling…' : 'Roll'}
    </button>
  );
}
