import type { FeedEvent } from '../domain/event.js';
import { chances, seedId, SLOT_MS } from './simulation.js';

/** Football kicks off between two esports events. */
const OFFSET_MS = SLOT_MS / 2;
/** A minute of the match. A whole match takes about seven real minutes. */
const MINUTE_MS = 4_000;
const HALF_TIME_MS = 30_000;
/** How long betting stops after a goal. */
const PAUSE_MS = 8_000;
const HALF = 45;
const FULL = 90;

/** Invented names. Never use real clubs or competitions here. */
const CLUBS = [
  'Harbour Athletic',
  'Red Clay Rovers',
  'Nine Rivers',
  'Dustbowl City',
  'Northgate Wanderers',
  'Cedar Town',
  'Lantern Park',
  'Saltmarsh',
  'Old Quarry',
  'Copperfield',
  'Sandbar United',
  'Windmill Lane',
];
const COMPETITION = 'Sample League';

/** The football match that starts in this slot, as it is at `now`. See `simulate`. */
export function simulateFootball(seed: string, slot: number, now: Date): FeedEvent {
  const chance = chances(seed, `football ${slot}`);
  const home = Math.floor(chance('home') * CLUBS.length);
  const away = (home + 1 + Math.floor(chance('away') * (CLUBS.length - 1))) % CLUBS.length;
  /** The goals that each side scores in an average match. */
  const rates = { home: 1.1 + chance('home rate') * 0.9, away: 0.8 + chance('away rate') * 0.8 };
  const startsAt = new Date(slot * SLOT_MS + OFFSET_MS);
  const event = {
    externalId: `simulated:${seedId(seed)}:football:${slot}`,
    game: 'FOOTBALL' as const,
    tournament: COMPETITION,
    home: CLUBS[home]!,
    away: CLUBS[away]!,
    bestOf: 1,
    startsAt,
  };
  if (now < startsAt) {
    return { ...event, status: 'UPCOMING', maps: [], clock: null, suspended: false };
  }

  const added = [1 + Math.floor(chance('added 1') * 3), 2 + Math.floor(chance('added 2') * 4)];
  const firstHalf = HALF + added[0]!;
  const length = firstHalf + HALF + added[1]!;
  const breakStarts = startsAt.getTime() + firstHalf * MINUTE_MS;
  const breakEnds = breakStarts + HALF_TIME_MS;
  /** When this many minutes have been played. */
  const timeAt = (played: number) =>
    startsAt.getTime() + played * MINUTE_MS + (played > firstHalf ? HALF_TIME_MS : 0);

  const goals = { home: 0, away: 0, winner: null };
  let lastGoalAt = -Infinity;
  for (const side of ['home', 'away'] as const) {
    // The time between goals at a steady rate, so few numbers are needed for a match.
    let played = 0;
    for (let next = 1; ; next++) {
      played += (-Math.log(1 - chance(`${side} goal ${next}`)) * FULL) / rates[side];
      if (played >= length || timeAt(played) > now.getTime()) break;
      goals[side]++;
      lastGoalAt = Math.max(lastGoalAt, timeAt(played));
    }
  }
  const live = (minute: number, limit: number, isBreak = false): FeedEvent => ({
    ...event,
    status: 'LIVE',
    maps: [goals],
    clock: { minute: Math.min(minute, limit), added: Math.max(0, minute - limit), isBreak },
    suspended: now.getTime() - lastGoalAt < PAUSE_MS,
  });
  // The first minute of a match is 1, not 0.
  const minute = Math.floor((now.getTime() - startsAt.getTime()) / MINUTE_MS) + 1;
  if (now.getTime() < breakStarts) return live(minute, HALF);
  if (now.getTime() < breakEnds) return live(HALF, HALF, true);
  if (now.getTime() < timeAt(length)) {
    return live(HALF + Math.floor((now.getTime() - breakEnds) / MINUTE_MS) + 1, FULL);
  }
  return {
    ...event,
    status: 'FINISHED',
    maps: [goals],
    clock: { minute: FULL, added: 0, isBreak: false },
    suspended: false,
  };
}
