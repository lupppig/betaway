import {
  OUTCOMES,
  SHARE_PAYOUT,
  type BetResponse,
  type EsportsEventResponse,
  type MarketResponse,
  type Outcome,
} from '@betaway/contracts';
import { acceptsBets, isSimulated, type EsportsEvent, type Market } from '../domain/event.js';
import { opposite, otherSide } from '../domain/order-book.js';
import type { Book, OrderDetails } from './esports.repository.js';

export function toEventResponse(event: EsportsEvent, book: Book, now: Date): EsportsEventResponse {
  const accepting = acceptsBets(event, now);
  return {
    id: event.id,
    game: event.game,
    tournament: event.tournament,
    home: event.home,
    away: event.away,
    bestOf: event.bestOf,
    startsAt: event.startsAt.toISOString(),
    status: event.status,
    maps: event.maps,
    clock: event.clock,
    version: event.version,
    simulated: isSimulated(event),
    markets: event.markets.map((market) => toMarketResponse(market, book, accepting)),
  };
}

function toMarketResponse(market: Market, book: Book, accepting: boolean): MarketResponse {
  const { id, kind, map, status, result } = market;
  // Whoever offers on one outcome sells the other one for the rest of the payout.
  const availableOn = (outcome: Outcome) =>
    book.levels
      .filter((level) => level.marketId === id && level.outcome === opposite(outcome))
      .map(({ price, shares }) => ({ price: otherSide(price), shares }));
  const [home, away] = OUTCOMES.map(availableOn);
  return {
    id,
    kind,
    map,
    status: status === 'OPEN' && !accepting ? 'SUSPENDED' : status,
    result,
    available: { HOME: home!, AWAY: away! },
    matched: Number(book.matched.get(id) ?? 0n),
  };
}

export function toBetResponse({ event, market, ...order }: OrderDetails): BetResponse {
  return {
    id: order.id,
    eventId: event.id,
    marketId: market.id,
    home: event.home,
    away: event.away,
    kind: market.kind,
    map: market.map,
    simulated: isSimulated(event),
    outcome: order.outcome,
    price: order.price,
    matched: Number(order.filledCost),
    pays: order.filled * SHARE_PAYOUT,
    offered: order.open * order.price,
    status: betStatus(order.outcome, market),
    createdAt: order.createdAt.toISOString(),
  };
}

function betStatus(outcome: Outcome, market: Market): BetResponse['status'] {
  if (market.status === 'VOID') return 'VOID';
  if (market.status !== 'SETTLED') return 'OPEN';
  return market.result === outcome ? 'WON' : 'LOST';
}
