import type { EventGame, MarketKind, MatchClock, Outcome } from '@betaway/contracts';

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
  game: EventGame;
  tournament: string;
  home: string;
  away: string;
  bestOf: number;
  startsAt: Date;
  status: EventStatus;
  /** In football, one entry with the goals and no winner. */
  maps: MapScore[];
  /** Null before the match, and for games without a match clock. */
  clock: MatchClock;
  /** The result may be about to change, or just has, so nobody may bet. */
  suspended: boolean;
}

export interface Market {
  id: string;
  kind: MarketKind;
  /** 0 is the whole event. */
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

/** The markets that an event of this game has. */
export function marketsOf({
  game,
  bestOf,
}: Pick<FeedEvent, 'game' | 'bestOf'>): Pick<Market, 'kind' | 'map'>[] {
  if (game === 'FOOTBALL') {
    const kinds = ['HOME_WIN', 'DRAW', 'AWAY_WIN', 'OVER_2_5', 'BOTH_SCORE'] as const;
    return kinds.map((kind) => ({ kind, map: 0 }));
  }
  return Array.from({ length: bestOf + 1 }, (_, map) => ({ kind: 'WINNER', map }));
}

/** The answer to a question about goals, if the score stays as it is. */
export function answerAt(
  kind: Exclude<MarketKind, 'WINNER'>,
  { home, away }: Pick<MapScore, 'home' | 'away'>,
): Outcome {
  const answers = {
    HOME_WIN: home > away,
    DRAW: home === away,
    AWAY_WIN: away > home,
    OVER_2_5: home + away > 2,
    BOTH_SCORE: home > 0 && away > 0,
  };
  return answers[kind] ? 'HOME' : 'AWAY';
}

/** The result that a report gives a market, or null while there is none. */
function resultOf({ kind, map }: Market, report: FeedEvent): Outcome | null {
  // A map counts as soon as it ends, and the whole event only once the feed says it is over.
  // That includes goals: a referee can still take one back.
  if (map > 0) return report.maps[map - 1]?.winner ?? null;
  if (report.status !== 'FINISHED') return null;
  if (kind === 'WINNER') return winnerOf(report);
  const goals = report.maps[0];
  return goals ? answerAt(kind, goals) : null;
}

/** What a report from the feed means for a market. A market that is decided never changes. */
export function nextMarket(market: Market, report: FeedEvent): Market {
  if (isDecided(market)) return market;
  if (report.status === 'CANCELLED') return { ...market, status: 'VOID' };
  const result = resultOf(market, report);
  if (result) return { ...market, status: 'SETTLED', result };
  // A map that was never needed, or a result that the feed cannot give.
  if (report.status === 'FINISHED') return { ...market, status: 'VOID' };
  return { ...market, status: report.suspended ? 'SUSPENDED' : 'OPEN' };
}

/**
 * Whether an earlier version invented the event during development. None are made any more,
 * but saved ones and their bets can still be reached, and screens must say what they are.
 */
export const isSimulated = ({ externalId }: Pick<FeedEvent, 'externalId'>) =>
  externalId.startsWith('simulated:');

/**
 * Whether a report is older than what is known. Events only move forwards in status and in
 * time. Several servers read the feed, so an old report can arrive late. A score can go down
 * when a goal is taken back, but only in a report from later in the match.
 */
export function isOutdated(event: EsportsEvent, report: FeedEvent): boolean {
  if (isOver(event.status)) return true;
  if (event.status === 'LIVE' && report.status === 'UPCOMING') return true;
  if (report.status !== 'LIVE') return false;
  const [before, after] = [timeOf(event), timeOf(report)];
  return after < before || (after === before && pointsOf(report) < pointsOf(event));
}

/** Every point or goal so far. */
const pointsOf = ({ maps }: Pick<FeedEvent, 'maps'>) =>
  maps.reduce((sum, { home, away }) => sum + home + away, 0);

/** How far the match clock has run, as one number that only grows. Half-time follows added time. */
function timeOf({ clock }: Pick<FeedEvent, 'clock'>): number {
  if (!clock) return 0;
  return clock.minute * 100 + (clock.isBreak ? 99 : clock.added);
}

/**
 * Whether offers that nobody has taken must end: when the event starts, and when betting
 * stops, or a goal is scored. Otherwise someone who sees the news first could take an offer made before it.
 */
export function endsOffers(event: EsportsEvent, report: FeedEvent, before: Market, after: Market) {
  const starts = event.status === 'UPCOMING' && report.status === 'LIVE';
  // A goal changes every football market, even if the report that suspended betting was missed.
  const scored = event.game === 'FOOTBALL' && pointsOf(report) !== pointsOf(event);
  return (
    starts || scored || (before.status === 'OPEN' && after.status !== 'OPEN') || isDecided(after)
  );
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
