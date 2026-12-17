import { SHARE_PAYOUT, type Outcome } from '@betaway/contracts';

/** An offer that waits for someone to take the other side. */
export interface Offer {
  orderId: string;
  userId: string;
  /** What its owner pays for a share. */
  price: number;
  open: number;
}

export interface Fill {
  offer: Offer;
  shares: number;
  /** What the new bet pays for each of these shares. */
  price: number;
}

/** The two sides of a bet pay exactly what the winner gets, so nothing is created or lost. */
export const otherSide = (price: number): number => SHARE_PAYOUT - price;
export const opposite = (outcome: Outcome): Outcome => (outcome === 'HOME' ? 'AWAY' : 'HOME');

/**
 * Matches a new bet with offers on the other outcome, which must come with the highest
 * price first and then the earliest. Each match is at the price of the offer, so the new bet
 * never pays more than `price` and may pay less.
 */
export function matchOffers(
  { price, shares }: { price: number; shares: number },
  offers: Iterable<Offer>,
): { fills: Fill[]; left: number } {
  const fills: Fill[] = [];
  let left = shares;
  for (const offer of offers) {
    const cost = otherSide(offer.price);
    if (left === 0 || cost > price) break;
    const taken = Math.min(left, offer.open);
    fills.push({ offer, shares: taken, price: cost });
    left -= taken;
  }
  return { fills, left };
}

export const costOf = (fills: Fill[]): bigint =>
  fills.reduce((sum, { shares, price }) => sum + BigInt(shares) * BigInt(price), 0n);
