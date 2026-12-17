import type { Dice } from '@betaway/contracts';
import type { CSSProperties } from 'react';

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

/** Where each face is on the cube, from 1 to 6. Opposite faces add up to 7. */
const PLACES = [
  'rotateY(0deg)',
  'rotateX(90deg)',
  'rotateY(90deg)',
  'rotateY(-90deg)',
  'rotateX(-90deg)',
  'rotateY(180deg)',
];
/** The turn of the whole cube that brings each face to the front. */
const TURNS = [
  'rotateY(0deg)',
  'rotateX(-90deg)',
  'rotateY(-90deg)',
  'rotateY(90deg)',
  'rotateX(90deg)',
  'rotateY(180deg)',
];

/**
 * A die that rolls as it appears and stops on its value, which the server decided.
 * Decorative: always shown with its value in text.
 */
export function Die({ value, size }: { value: number; size: string }) {
  return (
    <span
      aria-hidden
      className="die block shrink-0"
      style={{ '--die': size, '--turn': TURNS[value - 1] } as CSSProperties}
    >
      <span className="die-cube block">
        {FACES.map((dots, face) => (
          <span
            key={face}
            className="die-face"
            style={{ transform: `${PLACES[face]} translateZ(calc(var(--die) / 2))` }}
          >
            <svg viewBox="0 0 100 100" className="size-full">
              {dots.map(([x, y]) => (
                <circle
                  key={`${x} ${y}`}
                  cx={x}
                  cy={y}
                  r={face === 0 ? 14 : 9}
                  className={face === 0 ? 'fill-pip-red' : 'fill-ebony'}
                />
              ))}
            </svg>
          </span>
        ))}
      </span>
    </span>
  );
}

export function DicePair({ dice, size }: { dice: Dice; size: string }) {
  return (
    <span aria-hidden className="flex justify-center gap-6 p-2">
      {dice.map((value, index) => (
        <Die key={index} value={value} size={size} />
      ))}
    </span>
  );
}
