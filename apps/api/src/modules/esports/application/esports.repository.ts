import type { Outcome } from '@betaway/contracts';
import type { EsportsEvent, FeedEvent, Market } from '../domain/event.js';
import type { Fill, Offer } from '../domain/order-book.js';

export interface Order {
  id: string;
  marketId: string;
  userId: string;
  outcome: Outcome;
  price: number;
  open: number;
  filled: number;
  filledCost: bigint;
  createdAt: Date;
}

export interface NewOrder {
  marketId: string;
  userId: string;
  clientId: string;
  outcome: Outcome;
  price: number;
  open: number;
  fills: Fill[];
}

/** An order with what it was placed on. */
export interface OrderDetails extends Order {
  event: Pick<EsportsEvent, 'id' | 'externalId' | 'home' | 'away'>;
  market: Market;
}

/** The open shares on an outcome at one price. */
export interface BookLevel {
  marketId: string;
  outcome: Outcome;
  price: number;
  shares: number;
}

export interface Book {
  /** The highest prices on each outcome of each market, highest first. */
  levels: BookLevel[];
  /** The matched stakes of each market. */
  matched: Map<string, bigint>;
}

/** What each player has in a market. */
export interface Holding {
  userId: string;
  outcome: Outcome;
  filled: bigint;
  filledCost: bigint;
  openCost: bigint;
}

export abstract class EsportsRepository {
  abstract findEvent(id: string): Promise<EsportsEvent | null>;
  abstract listEvents(limits: {
    upcoming: number;
    finished: number;
  }): Promise<{ live: EsportsEvent[]; upcoming: EsportsEvent[]; finished: EsportsEvent[] }>;

  /** Every event that is not over. */
  abstract unfinished(): Promise<EsportsEvent[]>;
  /** Adds the events that are new, with their markets, and returns them all in the same order. */
  abstract register(reports: FeedEvent[]): Promise<EsportsEvent[]>;
  /** Notes that the feed still reports these events. */
  abstract markSeen(ids: string[], now: Date): Promise<void>;
  /**
   * Locks the event until the transaction ends. Everything that changes the event, its
   * markets or their bets takes this lock first, so that they happen in turn.
   */
  abstract lockEvent(id: string): Promise<EsportsEvent | null>;
  abstract updateEvent(id: string, report: FeedEvent, markets: Market[]): Promise<void>;

  /** Locks the event of a market, as above. */
  abstract lockEventOf(marketId: string): Promise<{ event: EsportsEvent; market: Market } | null>;
  /** Grows the event's version, because the book of one of its markets changed. */
  abstract touch(eventId: string): Promise<void>;
  /** Offers on an outcome of at least this price, in the order they are taken. */
  abstract offers(
    marketId: string,
    outcome: Outcome,
    minPrice: number,
    limit: number,
  ): Promise<Offer[]>;
  /** Whether the player has such an offer themselves. */
  abstract hasOffer(
    userId: string,
    marketId: string,
    outcome: Outcome,
    minPrice: number,
  ): Promise<boolean>;
  /** Saves an order, its fills, and what they change in the orders it was matched with. */
  abstract place(order: NewOrder): Promise<string>;
  abstract findOrder(id: string): Promise<Order | null>;
  abstract findByClientId(userId: string, clientId: string): Promise<Order | null>;
  /** Ends the offers of one order, or of the whole market. */
  abstract closeOffers(marketId: string, orderId?: string): Promise<void>;
  abstract holdings(marketId: string): Promise<Holding[]>;

  abstract book(marketIds: string[], depth: number): Promise<Book>;
  /** Newest first. Orders of which nothing was ever matched and nothing is offered are left out. */
  abstract orders(
    userId: string,
    eventId: string | undefined,
    limit: number,
  ): Promise<OrderDetails[]>;
}
