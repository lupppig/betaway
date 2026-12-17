'use client';

import { CHOICES, type Choice } from '@betaway/contracts';
import { CHOICE_NAMES, ChoiceSymbol } from './choice-symbol';

interface ChoiceButtonsProps {
  yourChoice: Choice | null;
  /** The player has already chosen in this round. */
  locked: boolean;
  pending: boolean;
  onChoose: (choice: Choice) => void;
}

export function ChoiceButtons({ yourChoice, locked, pending, onChoose }: ChoiceButtonsProps) {
  const unavailable = locked || pending;
  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Your choice">
      {CHOICES.map((choice) => {
        const chosen = yourChoice === choice;
        return (
          <button
            key={choice}
            type="button"
            aria-pressed={chosen}
            aria-disabled={unavailable}
            onClick={() => !unavailable && onChoose(choice)}
            className={`press flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-md font-semibold aria-disabled:cursor-default ${
              locked && !chosen
                ? 'bg-surface-raised text-muted [--symbol-detail:var(--color-surface-raised)]'
                : 'bg-lime text-ground [--symbol-detail:var(--color-lime)] hover:bg-lime-bright'
            }`}
          >
            <ChoiceSymbol choice={choice} className="size-14" />
            {CHOICE_NAMES[choice]}
          </button>
        );
      })}
    </div>
  );
}
