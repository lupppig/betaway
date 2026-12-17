import { SHARE_PAYOUT } from '@betaway/contracts';
import type { Payment } from '../../wallet/application/wallet.service.js';
import type { Market } from '../domain/event.js';
import type { Holding } from './esports.repository.js';

/** Money that leaves a market's pot. The key makes sure that it happens once. */
export interface Payout {
  key: string;
  kind: 'RETURN' | 'WINNINGS';
  payments: Payment[];
}

/** What to give back when offers end while the market goes on. */
export function returnOffers(marketId: string, version: number, holdings: Holding[]): Payout {
  return {
    key: `market:${marketId}:offers:${version}`,
    kind: 'RETURN',
    payments: sumByUser(holdings, ({ openCost }) => openCost),
  };
}

/** What a decided market pays. Call it after its offers have ended and been returned. */
export function settle(market: Market, holdings: Holding[]): Payout {
  if (market.status === 'VOID') {
    return {
      key: `market:${market.id}:settle`,
      kind: 'RETURN',
      payments: sumByUser(holdings, ({ filledCost }) => filledCost),
    };
  }
  return {
    key: `market:${market.id}:settle`,
    kind: 'WINNINGS',
    payments: sumByUser(holdings, ({ outcome, filled }) =>
      outcome === market.result ? filled * BigInt(SHARE_PAYOUT) : 0n,
    ),
  };
}

function sumByUser(holdings: Holding[], amountOf: (holding: Holding) => bigint): Payment[] {
  const sums = new Map<string, bigint>();
  for (const holding of holdings) {
    const amount = amountOf(holding);
    if (amount > 0n) sums.set(holding.userId, (sums.get(holding.userId) ?? 0n) + amount);
  }
  return [...sums].map(([userId, amount]) => ({ userId, amount }));
}
