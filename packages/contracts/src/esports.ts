import { z } from 'zod';
import { MAX_STAKE, MIN_STAKE } from './matches.js';
import { amountSchema } from './wallet.js';

export const SPORTS = ['FOOTBALL'] as const;
export const ESPORTS_GAMES = ['CS2', 'VALORANT', 'DOTA_2', 'LEAGUE_OF_LEGENDS'] as const;
export const EVENT_GAMES = [...SPORTS, ...ESPORTS_GAMES] as const;
/**
 * What can be bet on now. Esports is switched off while Betaway starts with football: no new
 * events of it are made, and bets already placed on it still settle.
 */
export const OFFERED_GAMES: readonly EventGame[] = ['FOOTBALL'];
/**
 * What a market asks. WINNER has a side for each team. The others are questions of yes or no,
 * so that a draw needs no third side: HOME is yes and AWAY is no.
 */
export const MARKET_KINDS = [
  'WINNER',
  'HOME_WIN',
  'DRAW',
  'AWAY_WIN',
  'OVER_2_5',
  'BOTH_SCORE',
] as const;
export const OUTCOMES = ['HOME', 'AWAY'] as const;

/**
 * Bets are made of shares. A winning share pays this many kobo and a losing one nothing, so
 * a share at 40 costs 40 kobo, has decimal odds of 2.50, and its other side costs 60.
 */
export const SHARE_PAYOUT = 100;

export const outcomeSchema = z.enum(OUTCOMES);
export const priceSchema = z
  .int()
  .min(1)
  .max(SHARE_PAYOUT - 1);

/** Decimal odds, rounded for display. The price is what counts. */
export const oddsOf = (price: number): string => (SHARE_PAYOUT / price).toFixed(2);

/**
 * The shares that a stake buys at a price. What is left over is not staked, unless that would
 * put less than the minimum stake at risk: then it buys one more share, so a ₦100 stake never
 * becomes ₦99.90.
 */
export const sharesFor = (stake: number, price: number): number => {
  const shares = Math.floor(stake / price);
  return shares * price >= MIN_STAKE ? shares : Math.ceil(MIN_STAKE / price);
};

export const placeBetSchema = z.object({
  /** Made by the client. Sending the same one again does not place another bet. */
  clientId: z.uuid(),
  outcome: outcomeSchema,
  /** The most to pay for a share, which sets the lowest odds to accept. */
  price: priceSchema,
  /** The most to spend. A better price costs less. */
  stake: amountSchema.min(MIN_STAKE).max(MAX_STAKE),
  /**
   * What happens to the part that nobody takes now. True leaves it as an offer for others,
   * and false drops it.
   */
  keepOffer: z.boolean(),
});

/** The shares that a player can have at one price, summed over everyone who offers it. */
const levelSchema = z.object({ price: priceSchema, shares: z.int() });

export const marketSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MARKET_KINDS),
  /** The map it asks about. 0 is the whole event. */
  map: z.int(),
  /** Suspended also covers an event that the feed has stopped reporting. */
  status: z.enum(['OPEN', 'SUSPENDED', 'SETTLED', 'VOID']),
  result: outcomeSchema.nullable(),
  /** What can be taken on each outcome, the best odds first. */
  available: z.object({ HOME: z.array(levelSchema), AWAY: z.array(levelSchema) }),
  /** The stakes that are matched. */
  matched: amountSchema,
});

export const esportsMapSchema = z.object({
  home: z.int(),
  away: z.int(),
  winner: outcomeSchema.nullable(),
});

export const esportsEventSchema = z.object({
  id: z.uuid(),
  game: z.enum(EVENT_GAMES),
  tournament: z.string(),
  home: z.string(),
  away: z.string(),
  bestOf: z.int(),
  startsAt: z.iso.datetime(),
  status: z.enum(['UPCOMING', 'LIVE', 'FINISHED', 'CANCELLED']),
  /** Played maps and the current one. In football, one entry with the goals. */
  maps: z.array(esportsMapSchema),
  /** Null before the match, and for games without a match clock. */
  clock: z
    .object({
      minute: z.int(),
      /** Minutes of added time on top of `minute`. */
      added: z.int(),
      /** Half-time. */
      isBreak: z.boolean(),
    })
    .nullable(),
  version: z.int(),
  /**
   * Invented by an earlier version during development. None are made any more, but saved
   * ones can still be opened from a bet. Screens must say so.
   */
  simulated: z.boolean(),
  /** The main market or markets first. */
  markets: z.array(marketSchema),
});

export const esportsEventsSchema = z.object({
  live: z.array(esportsEventSchema),
  /** The next to start first. */
  upcoming: z.array(esportsEventSchema),
  /** The latest first. */
  finished: z.array(esportsEventSchema),
});

/** One of the player's own bets. */
export const betSchema = z.object({
  id: z.uuid(),
  eventId: z.uuid(),
  marketId: z.uuid(),
  home: z.string(),
  away: z.string(),
  kind: z.enum(MARKET_KINDS),
  map: z.int(),
  /** Placed on an event that an earlier version invented. Screens must say so. */
  simulated: z.boolean(),
  outcome: outcomeSchema,
  price: priceSchema,
  /** The stake that someone has taken the other side of, and what it pays if it wins. */
  matched: amountSchema,
  pays: amountSchema,
  /** The part of the stake that is still offered to others. */
  offered: amountSchema,
  status: z.enum(['OPEN', 'WON', 'LOST', 'VOID']),
  createdAt: z.iso.datetime(),
});

export const betsSchema = z.array(betSchema);
export const betsQuerySchema = z.object({ eventId: z.uuid().optional() });

/** Sent by a client to follow an event. The server answers with `{ ok: boolean }`. */
export const FOLLOW_EVENT = 'esports:follow';
export const followEventSchema = z.object({ eventId: z.uuid() });
/** An event or the book of one of its markets changed. The payload is the whole event. */
export const ESPORTS_EVENT = 'esports:event';
/** The player's own bets changed. Load them again. */
export const BETS_CHANGED = 'esports:bets';

export type EsportsGame = (typeof ESPORTS_GAMES)[number];
export type EventGame = (typeof EVENT_GAMES)[number];
export type MarketKind = (typeof MARKET_KINDS)[number];
export type MatchClock = EsportsEventResponse['clock'];
export type Outcome = z.infer<typeof outcomeSchema>;
export type PlaceBetInput = z.infer<typeof placeBetSchema>;
export type BetsQuery = z.infer<typeof betsQuerySchema>;
export type MarketResponse = z.infer<typeof marketSchema>;
export type EsportsEventResponse = z.infer<typeof esportsEventSchema>;
export type EsportsEventsResponse = z.infer<typeof esportsEventsSchema>;
export type BetResponse = z.infer<typeof betSchema>;
