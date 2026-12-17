import type { EsportsGame, Outcome } from '@betaway/contracts';

export type EventStatus = 'UPCOMING' | 'LIVE' | 'FINISHED' | 'CANCELLED';
export type MarketStatus = 'OPEN' | 'SUSPENDED' | 'SETTLED' | 'VOID';

export type MapScore = {
  home: number;
  away: number;
  winner: Outcome | null;
};

/** Everything a feed knows about an event at one moment. */
export interface FeedEvent {
  /** The feed's own ID. */
  externalId: string;
  game: EsportsGame;
  tournament: string;
  home: string;
  away: string;
  bestOf: number;
  startsAt: Date;
  status: EventStatus;
  maps: MapScore[];
  /** The result may be about to change, or just has, so nobody may bet. */
  suspended: boolean;
}

export interface Market {
  id: string;
  /** 0 is the winner of the event. */
  map: number;
  status: MarketStatus;
  result: Outcome | null;
}

export interface EsportsEvent extends Omit<FeedEvent, 'suspended'> {
  id: string;
  version: number;
  /** When the feed last reported it. */
  seenAt: Date;
  markets: Market[];
}

/** Without news for this long, the score we show may be wrong. */
const MAX_SILENCE_MS = 15_000;

const isOver = (status: EventStatus) => status === 'FINISHED' || status === 'CANCELLED';
const isDecided = ({ status }: Market) => status === 'SETTLED' || status === 'VOID';

/** The side that has won more than half of the maps. */
export function winnerOf({ maps, bestOf }: Pick<FeedEvent, 'maps' | 'bestOf'>): Outcome | null {
  const won = (side: Outcome) => maps.filter(({ winner }) => winner === side).length;
  return won('HOME') > bestOf / 2 ? 'HOME' : won('AWAY') > bestOf / 2 ? 'AWAY' : null;
}

/** What a report from the feed means for a market. A market that is decided never changes. */
export function nextMarket(market: Market, report: FeedEvent): Market {
  if (isDecided(market)) return market;
  if (report.status === 'CANCELLED') return { ...market, status: 'VOID' };
  const result =
    market.map === 0 ? winnerOf(report) : (report.maps[market.map - 1]?.winner ?? null);
  // The event's winner counts only once the feed says that it is over.
  if (result && (market.map > 0 || report.status === 'FINISHED')) {
    return { ...market, status: 'SETTLED', result };
  }
  // A map that was never needed, or a result that the feed cannot give.
  if (report.status === 'FINISHED') return { ...market, status: 'VOID' };
  return { ...market, status: report.suspended ? 'SUSPENDED' : 'OPEN' };
}

/** Whether a report is older than what is known. Events only move forwards. */
export function isOutdated(event: EsportsEvent, report: FeedEvent): boolean {
  if (isOver(event.status)) return true;
  return event.status === 'LIVE' && report.status === 'UPCOMING';
}

/**
 * Whether offers that nobody has taken must end: when the event starts, and when betting
 * stops. Otherwise someone who sees the news first could take an offer made before it.
 */
export function endsOffers(event: EsportsEvent, report: FeedEvent, before: Market, after: Market) {
  const starts = event.status === 'UPCOMING' && report.status === 'LIVE';
  return starts || (before.status === 'OPEN' && after.status !== 'OPEN') || isDecided(after);
}

/**
 * Whether the event can be bet on at this moment. An event that should have started but has
 * not been reported live may be running already.
 */
export function acceptsBets({ status, startsAt, seenAt }: EsportsEvent, now: Date): boolean {
  if (isOver(status)) return false;
  if (now.getTime() - seenAt.getTime() > MAX_SILENCE_MS) return false;
  return status === 'LIVE' || now < startsAt;
}
