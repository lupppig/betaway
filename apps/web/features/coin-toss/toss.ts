export type Side = 'heads' | 'tails';

export const SIDES: readonly Side[] = ['heads', 'tails'];

/** A fair toss: one bit from the browser's cryptographic random source. */
export function toss(): Side {
  const [value = 0] = crypto.getRandomValues(new Uint8Array(1));
  return value & 1 ? 'heads' : 'tails';
}

/** The next resting angle: at least five more full turns, ending with `side` facing up. */
export function nextRotation(current: number, side: Side): number {
  const turns = Math.ceil(current / 360) + 5;
  return turns * 360 + (side === 'tails' ? 180 : 0);
}
