import type { Choice } from '@betaway/contracts';

export const CHOICE_NAMES: Record<Choice, string> = {
  ROCK: 'Rock',
  PAPER: 'Paper',
  SCISSORS: 'Scissors',
};

/** Decorative: always shown with the choice's name. */
export function ChoiceSymbol({ choice, className = '' }: { choice: Choice; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      {SHAPES[choice]}
    </svg>
  );
}

const SHAPES: Record<Choice, React.ReactNode> = {
  ROCK: (
    <>
      <path fill="currentColor" d="M30 18 64 12 88 36 92 66 70 88 28 86 8 60 12 34Z" />
      <path
        fill="none"
        stroke="var(--symbol-detail)"
        strokeWidth="4"
        strokeLinejoin="round"
        d="M30 18 42 42 12 34M42 42 64 12M42 42 60 62 92 66M60 62 70 88"
      />
    </>
  ),
  PAPER: (
    <>
      <path fill="currentColor" d="M20 6H62L82 26V94H20Z" />
      <path
        fill="none"
        stroke="var(--symbol-detail)"
        strokeWidth="4"
        d="M62 6V26H82M32 44H70M32 58H70M32 72H56"
      />
    </>
  ),
  SCISSORS: (
    <>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="11"
        strokeLinecap="round"
        d="M28 8 64 66M72 8 36 66"
      />
      <circle cx="28" cy="78" r="13" fill="none" stroke="currentColor" strokeWidth="9" />
      <circle cx="72" cy="78" r="13" fill="none" stroke="currentColor" strokeWidth="9" />
      <circle cx="50" cy="43" r="3.5" fill="var(--symbol-detail)" />
    </>
  ),
};
