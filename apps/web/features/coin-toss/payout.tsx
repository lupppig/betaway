import type { CSSProperties } from 'react';
import { ChipFace } from './chip';

const CHIPS = Array.from({ length: 14 }, (_, index) => ({
  id: index,
  side: index % 2 ? ('heads' as const) : ('tails' as const),
  style: {
    '--angle': `${(index * 360) / 14 + (index % 3) * 7}deg`,
    '--distance': `${14 + ((index * 5) % 9)}rem`,
    '--delay': `${(index % 4) * 25}ms`,
  } as CSSProperties,
}));

/** Small chips thrown outwards from the winning chip. */
export function Payout() {
  return (
    <div className="payout pointer-events-none absolute inset-0 -z-10" aria-hidden>
      {CHIPS.map(({ id, side, style }) => (
        <span key={id} className="absolute top-1/2 left-1/2 w-14" style={style}>
          <ChipFace side={side} />
        </span>
      ))}
    </div>
  );
}
