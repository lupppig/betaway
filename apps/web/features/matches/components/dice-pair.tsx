import type { Dice } from '@betaway/contracts';

const [NEAR, MIDDLE, FAR] = [26, 50, 74];
const CENTRE = [MIDDLE, MIDDLE];
const DIAGONAL = [
  [NEAR, NEAR],
  [FAR, FAR],
];
const CORNERS = [...DIAGONAL, [FAR, NEAR], [NEAR, FAR]];
/** Where the dots are on each face, from 1 to 6. */
const FACES = [
  [CENTRE],
  DIAGONAL,
  [...DIAGONAL, CENTRE],
  CORNERS,
  [...CORNERS, CENTRE],
  [...CORNERS, [NEAR, MIDDLE], [FAR, MIDDLE]],
];

/** One die that tumbles as it appears. Decorative: always shown with its value in text. */
export function Die({ value, className = 'h-full' }: { value: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`dice-tumble ${className}`}>
      <rect x="4" y="4" width="92" height="92" rx="20" fill="currentColor" />
      {FACES[value - 1]!.map(([x, y]) => (
        <circle key={`${x} ${y}`} cx={x} cy={y} r="9.5" fill="var(--symbol-detail)" />
      ))}
    </svg>
  );
}

export function DicePair({ dice, className = '' }: { dice: Dice; className?: string }) {
  return (
    <span aria-hidden className={`flex justify-center gap-1.5 ${className}`}>
      {dice.map((value, index) => (
        <Die key={index} value={value} />
      ))}
    </span>
  );
}
