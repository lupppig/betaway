const PLACES = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export const placeName = (index: number): string => PLACES[index] ?? `${index + 1}th`;

/**
 * What each place would win from a pot if nobody tied. Only for display: the server works
 * out the prizes. First place gets what rounding leaves, as it does there.
 */
export function splitPot(pot: number, split: number[]): { percent: number; amount: number }[] {
  const prizes = split.map((percent) => ({ percent, amount: Math.floor((pot * percent) / 100) }));
  const left = pot - prizes.reduce((sum, { amount }) => sum + amount, 0);
  return prizes.map((prize, index) =>
    index === 0 ? { ...prize, amount: prize.amount + left } : prize,
  );
}
