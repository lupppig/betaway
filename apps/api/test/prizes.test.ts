import { prizeSplitSchema } from '@betaway/contracts';
import { describe, expect, it } from 'vitest';
import type { Match } from '../src/modules/matches/domain/match.js';
import { prizesOf } from '../src/modules/matches/domain/prizes.js';

/** A finished match. The first player is the winner. */
function finished(scores: number[], prizeSplit: number[], stake = 1_000n): Match {
  return {
    id: 'match',
    roomId: 'room',
    openedBy: '0',
    game: 'ROCK_PAPER_SCISSORS',
    status: 'FINISHED',
    totalRounds: 3,
    clockMinutes: null,
    stake,
    prizeSplit,
    seats: null,
    listed: false,
    version: 1,
    dueAt: null,
    winnerId: '0',
    players: scores.map((score, index) => ({ userId: `${index}`, status: 'ACCEPTED', score })),
    play: null,
  };
}
const amounts = (match: Match) => {
  const prizes = prizesOf(match);
  return match.players.map(({ userId }) => prizes.get(userId));
};

describe('prizes', () => {
  it('pays the winner everything, or each place its share', () => {
    expect(amounts(finished([5, 3, 1], [100]))).toEqual([3_000n, 0n, 0n]);
    expect(amounts(finished([5, 3, 1], [60, 30, 10]))).toEqual([1_800n, 900n, 300n]);
    expect(amounts(finished([5, 3, 1, 0], [70, 30]))).toEqual([2_800n, 1_200n, 0n, 0n]);
  });

  it('shares the prizes that tied players cover', () => {
    // Second and third together win 40%.
    expect(amounts(finished([5, 2, 2], [60, 30, 10]))).toEqual([1_800n, 600n, 600n]);
    // Two tie for third, and only third is paid.
    expect(amounts(finished([5, 3, 1, 1], [60, 30, 10]))).toEqual([2_400n, 1_200n, 200n, 200n]);
  });

  it('gives the winner what rounding leaves, and always pays out exactly the pot', () => {
    expect(amounts(finished([5, 1, 1, 1], [50, 50], 101n))).toEqual([203n, 67n, 67n, 67n]);
    for (const stake of [1n, 7n, 10_001n, 9_999_999n]) {
      for (const split of [[100], [51, 49], [34, 33, 33], [60, 30, 10], [97, 1, 1, 1]]) {
        for (const scores of [
          [9, 5, 4, 3, 2],
          [9, 4, 4, 4, 4],
          [9, 5, 5, 1, 1],
          [9, 5, 1, 1, 1],
        ]) {
          const paid = amounts(finished(scores, split, stake)) as bigint[];
          expect(paid.reduce((sum, amount) => sum + amount, 0n)).toBe(stake * 5n);
          expect(paid.every((amount) => amount >= 0n)).toBe(true);
        }
      }
    }
  });

  it('accepts only splits that add up to 100 and never favour a lower place', () => {
    for (const split of [[100], [50, 50], [40, 25, 20, 15]]) {
      expect(prizeSplitSchema.safeParse(split).success).toBe(true);
    }
    for (const split of [[], [40, 20, 10], [110], [40, 60], [100, 0], [99.5, 0.5]]) {
      expect(prizeSplitSchema.safeParse(split).success).toBe(false);
    }
  });
});
