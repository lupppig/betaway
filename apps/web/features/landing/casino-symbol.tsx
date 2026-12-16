import { LogoMark } from '@/components/logo-mark';
import { ChipFace } from '@/features/coin-toss/chip';

const SUITS = {
  spade:
    'M50 8C62 30 90 42 90 64c0 22-26 26-35 10 1 9 4 14 10 18H35c6-4 9-9 10-18-9 16-35 12-35-10C10 42 38 30 50 8Z',
  heart: 'M50 90C22 66 8 50 8 33 8 10 38 4 50 27 62 4 92 10 92 33c0 17-14 33-42 57Z',
  diamond: 'M50 6 86 50 50 94 14 50Z',
  club: 'M50 8a20 20 0 0 1 17 31 20 20 0 1 1-12 34c1 9 4 15 10 19H35c6-4 9-10 10-19a20 20 0 1 1-12-34A20 20 0 0 1 50 8Z',
};

export type CasinoSymbolName = keyof typeof SUITS | 'heads' | 'tails' | 'logo';

/** A card suit, a chip face or the logo. */
export function CasinoSymbol({ symbol }: { symbol: CasinoSymbolName }) {
  if (symbol === 'logo') return <LogoMark />;
  if (symbol === 'heads' || symbol === 'tails') return <ChipFace side={symbol} />;
  return (
    <svg viewBox="0 0 100 100" fill="currentColor">
      <path d={SUITS[symbol]} />
    </svg>
  );
}
