import { isDrawn, type Match } from './match.js';

/** Everyone who has accepted pays the stake. */
export function potOf(match: Match): bigint {
  return match.stake * BigInt(accepted(match).length);
}

/**
 * What each player of a finished match wins. After a draw, everyone gets their stake back. Players with equal scores share the prizes of
 * the places they cover. Amounts are rounded down, and first place gets what remains, so
 * the prizes always add up to the pot.
 */
export function prizesOf(match: Match): Map<string, bigint> {
  if (isDrawn(match)) {
    return new Map(accepted(match).map(({ userId }) => [userId, match.stake]));
  }
  if (match.status !== 'FINISHED' || !match.winnerId) return new Map();
  const { winnerId, prizeSplit } = match;
  const pot = potOf(match);
  const prizes = new Map<string, bigint>();

  // Tie-breaks can leave the winner level on points, so the winner is placed first by name.
  const others = accepted(match).filter(({ userId }) => userId !== winnerId);
  const scores = [...new Set(others.map(({ score }) => score))].sort((a, b) => b - a);
  let place = 1;
  for (const score of scores) {
    const tied = others.filter((player) => player.score === score);
    const share = prizeSplit
      .slice(place, place + tied.length)
      .reduce((sum, percent) => sum + percent, 0);
    const prize = (pot * BigInt(share)) / (100n * BigInt(tied.length));
    for (const { userId } of tied) prizes.set(userId, prize);
    place += tied.length;
  }
  const paid = [...prizes.values()].reduce((sum, prize) => sum + prize, 0n);
  return prizes.set(winnerId, pot - paid);
}

/** Money that a change to a match moves. */
export interface Movement {
  kind: 'STAKE' | 'RETURN' | 'PRIZE';
  payments: { userId: string; amount: bigint }[];
}

/**
 * Compares a match before and after a change. Accepting pays the stake, withdrawing or
 * cancelling returns it, and finishing pays the prizes. `before` is null for a new match.
 */
export function movementOf(before: Match | null, after: Match): Movement | null {
  if (after.stake === 0n) return null;
  if (after.status === 'FINISHED') {
    const payments = [...prizesOf(after)]
      .map(([userId, amount]) => ({ userId, amount }))
      .filter(({ amount }) => amount > 0n);
    return { kind: 'PRIZE', payments };
  }
  const had = new Set(before ? accepted(before).map(({ userId }) => userId) : []);
  const has = new Set(
    after.status === 'CANCELLED' ? [] : accepted(after).map(({ userId }) => userId),
  );
  const pay = (userIds: string[]) => userIds.map((userId) => ({ userId, amount: after.stake }));
  const joined = [...has].filter((userId) => !had.has(userId));
  if (joined.length > 0) return { kind: 'STAKE', payments: pay(joined) };
  const left = [...had].filter((userId) => !has.has(userId));
  return left.length > 0 ? { kind: 'RETURN', payments: pay(left) } : null;
}

const accepted = ({ players }: Match) => players.filter(({ status }) => status === 'ACCEPTED');
