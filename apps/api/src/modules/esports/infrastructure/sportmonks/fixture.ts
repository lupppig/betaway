import { z } from 'zod';
import type { MatchClock } from '@betaway/contracts';
import type { EventStatus, FeedEvent, MapScore } from '../../domain/event.js';

/** The parts of a Sportmonks fixture that Betaway reads. Anything else in it is ignored. */
export const fixtureSchema = z.object({
  id: z.int(),
  starting_at_timestamp: z.int(),
  state: z.object({ developer_name: z.string() }),
  league: z.object({ name: z.string() }).nullish(),
  participants: z.array(
    z.object({ name: z.string(), meta: z.object({ location: z.string().nullish() }) }),
  ),
  scores: z
    .array(
      z.object({
        description: z.string(),
        score: z.object({ goals: z.int(), participant: z.string() }),
      }),
    )
    .default([]),
  periods: z
    .array(
      z.object({
        sort_order: z.int(),
        ticking: z.boolean(),
        counts_from: z.int(),
        period_length: z.int().nullish(),
        minutes: z.int().nullish(),
      }),
    )
    .default([]),
});
export type Fixture = z.infer<typeof fixtureSchema>;

/** The prefix of the IDs that Betaway gives to Sportmonks fixtures. */
export const SPORTMONKS_ID = 'sportmonks:';

type Reading = { status: EventStatus; suspended: boolean; afterRegularTime?: boolean };
/**
 * What each Sportmonks state means here. Betting is suspended whenever the score cannot be
 * trusted. Every market is about regular time, so extra time and penalties change nothing.
 */
const STATES: Record<string, Reading> = {
  NS: { status: 'UPCOMING', suspended: false },
  TBA: { status: 'UPCOMING', suspended: false },
  PENDING: { status: 'UPCOMING', suspended: false },
  DELAYED: { status: 'UPCOMING', suspended: true },
  INPLAY_1ST_HALF: { status: 'LIVE', suspended: false },
  HT: { status: 'LIVE', suspended: false },
  BREAK: { status: 'LIVE', suspended: false },
  INPLAY_2ND_HALF: { status: 'LIVE', suspended: false },
  SUSPENDED: { status: 'LIVE', suspended: true },
  INTERRUPTED: { status: 'LIVE', suspended: true },
  AWAITING_UPDATES: { status: 'LIVE', suspended: true },
  EXTRA_TIME_BREAK: { status: 'LIVE', suspended: true, afterRegularTime: true },
  INPLAY_ET: { status: 'LIVE', suspended: true, afterRegularTime: true },
  INPLAY_ET_SECOND_HALF: { status: 'LIVE', suspended: true, afterRegularTime: true },
  PEN_BREAK: { status: 'LIVE', suspended: true, afterRegularTime: true },
  INPLAY_PENALTIES: { status: 'LIVE', suspended: true, afterRegularTime: true },
  FT: { status: 'FINISHED', suspended: false, afterRegularTime: true },
  AET: { status: 'FINISHED', suspended: false, afterRegularTime: true },
  FT_PEN: { status: 'FINISHED', suspended: false, afterRegularTime: true },
  // Not played, or decided off the pitch. Every bet is returned.
  POSTPONED: { status: 'CANCELLED', suspended: false },
  CANCELLED: { status: 'CANCELLED', suspended: false },
  ABANDONED: { status: 'CANCELLED', suspended: false },
  WO: { status: 'CANCELLED', suspended: false },
  AWARDED: { status: 'CANCELLED', suspended: false },
  DELETED: { status: 'CANCELLED', suspended: false },
};
const BREAKS = new Set(['HT', 'BREAK', 'EXTRA_TIME_BREAK', 'PEN_BREAK']);
const HALF = 45;
const FULL = 90;

/** A fixture as the feed reports it, or null for one that Betaway cannot offer. */
export function toFeedEvent(fixture: Fixture): FeedEvent | null {
  const side = (location: string) =>
    fixture.participants.find(({ meta }) => meta.location === location)?.name;
  const [home, away] = [side('home'), side('away')];
  if (!home || !away) return null;
  const state = fixture.state.developer_name;
  // A state added later. Shown, but nobody can bet until it is known.
  const reading = STATES[state] ?? { status: 'LIVE', suspended: true };
  const startsAt = new Date(fixture.starting_at_timestamp * 1000);
  const isPlayed = reading.status === 'LIVE' || reading.status === 'FINISHED';
  return {
    externalId: `${SPORTMONKS_ID}${fixture.id}`,
    game: 'FOOTBALL',
    tournament: fixture.league?.name ?? 'Football',
    home,
    away,
    bestOf: 1,
    startsAt,
    status: reading.status,
    suspended: reading.suspended,
    maps: isPlayed ? [goalsOf(fixture, reading.afterRegularTime === true)] : [],
    clock: isPlayed ? clockOf(fixture, reading.status, state) : null,
  };
}

/** The goals so far, or after 90 minutes and added time. */
function goalsOf({ scores }: Fixture, afterRegularTime: boolean): MapScore {
  const at = (description: string) => {
    const lines = scores.filter((line) => line.description === description);
    if (lines.length === 0) return null;
    const goals = (side: string) =>
      lines.find(({ score }) => score.participant === side)?.score.goals ?? 0;
    return { home: goals('home'), away: goals('away'), winner: null };
  };
  // "2ND_HALF" counts every goal up to the end of the second half.
  const regular = afterRegularTime ? at('2ND_HALF') : null;
  return regular ?? at('CURRENT') ?? { home: 0, away: 0, winner: null };
}

function clockOf({ periods }: Fixture, status: EventStatus, state: string): MatchClock {
  if (status === 'FINISHED') return { minute: FULL, added: 0, isBreak: false };
  const sorted = periods.toSorted((a, b) => a.sort_order - b.sort_order);
  const period = sorted.find(({ ticking }) => ticking) ?? sorted.at(-1);
  if (!period) return { minute: 1, added: 0, isBreak: BREAKS.has(state) };
  const end = period.counts_from + (period.period_length ?? HALF);
  if (BREAKS.has(state)) return { minute: end, added: 0, isBreak: true };
  // The first minute of a half is counted as its first, not as the minute before it.
  const minute = Math.max(period.counts_from + 1, (period.minutes ?? 0) + 1);
  return { minute: Math.min(minute, end), added: Math.max(0, minute - end), isBreak: false };
}
