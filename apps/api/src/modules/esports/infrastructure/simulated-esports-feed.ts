import { randomBytes } from 'node:crypto';
import { ESPORTS_GAMES, OFFERED_GAMES, type EsportsGame, type Outcome } from '@betaway/contracts';
import type { RedisService } from '../../../infrastructure/redis/redis.service.js';
import { EsportsFeed } from '../application/esports-feed.js';
import {
  isSimulated,
  winnerOf,
  type EsportsEvent,
  type FeedEvent,
  type MapScore,
} from '../domain/event.js';
import { chances, seedId, SLOT_MS } from './simulation.js';
import { simulateFootball } from './simulated-football.js';

const SEED_KEY = 'esports:simulation-seed';
const BEST_OF = 3;
const POINT_MS = 5_000;
const BREAK_MS = 20_000;
/** How long betting stops after a map ends. */
const PAUSE_MS = 6_000;
/** Slots to report before and after the current one. Every event lasts less than this. */
const PAST_SLOTS = 10;
const FUTURE_SLOTS = 10;

/** Points that win a map: rounds in the shooters, and kills in the others. */
const TARGETS: Record<EsportsGame, number> = {
  CS2: 13,
  VALORANT: 13,
  DOTA_2: 20,
  LEAGUE_OF_LEGENDS: 15,
};
/** Invented names. Never use real teams or tournaments here. */
const TEAMS = [
  'Ember',
  'Static',
  'Lagos Nine',
  'Night Shift',
  'Cobalt',
  'Red Kite',
  'Paper Tigers',
  'Overcast',
  'Third Rail',
  'Harmattan',
  'Low Tide',
  'Glasshouse',
];
const TOURNAMENT = 'Sample Invitational';
/** Long after any match would have ended. */
const ORPHAN_AFTER_MS = 6 * 3_600_000;

/**
 * Invents events until a data company is chosen. An event is worked out from the time and a
 * secret seed alone, so every server reports the same one and nothing has to be saved.
 * Nobody can work out the results without the seed.
 */
export class SimulatedEsportsFeed extends EsportsFeed {
  /**
   * `withFootball` is false when real football comes from another feed. When it is true, this
   * is the only feed, and it also ends events that a feed which was removed left unfinished.
   */
  constructor(
    private readonly redis: RedisService,
    private readonly withFootball = true,
  ) {
    super();
  }

  async read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]> {
    const seed = await this.seed();
    const slot = Math.floor(now.getTime() / SLOT_MS);
    const slots = Array.from(
      { length: PAST_SLOTS + FUTURE_SLOTS + 1 },
      (_, index) => slot - PAST_SLOTS + index,
    );
    const current = slots
      .flatMap((each) => [
        simulate(seed, each, now),
        ...(this.withFootball ? [simulateFootball(seed, each, now)] : []),
      ])
      .filter(({ game }) => OFFERED_GAMES.includes(game));
    const reported = new Set(current.map(({ externalId }) => externalId));
    const older = unfinished
      .filter((event) => isSimulated(event) && !reported.has(event.externalId))
      .map((event): FeedEvent => {
        const play = event.game === 'FOOTBALL' ? simulateFootball : simulate;
        const again = play(seed, Math.floor(event.startsAt.getTime() / SLOT_MS), now);
        // The seed was lost, and the rest of the event with it.
        if (again.externalId !== event.externalId) {
          return { ...event, status: 'CANCELLED', suspended: false };
        }
        return again;
      });
    // Nothing will ever report these again, so their bets would wait for ever. Every stake is
    // returned once they would long have ended.
    const orphans = this.withFootball
      ? unfinished
          .filter(
            (event) =>
              !isSimulated(event) && now.getTime() - event.startsAt.getTime() > ORPHAN_AFTER_MS,
          )
          .map((event): FeedEvent => ({ ...event, status: 'CANCELLED', suspended: false }))
      : [];
    return [...current, ...older, ...orphans];
  }

  /** It lives in Redis because losing it only changes events that are invented anyway. */
  private async seed(): Promise<string> {
    const { client } = this.redis;
    await client.set(SEED_KEY, randomBytes(32).toString('hex'), 'NX');
    return (await client.get(SEED_KEY))!;
  }
}

/**
 * The esports event that starts in this slot, as it is at `now`. Its game is the same whichever
 * games are offered, so that an event already known stays the same.
 */
export function simulate(seed: string, slot: number, now: Date): FeedEvent {
  const chance = chances(seed, String(slot));

  const game = ESPORTS_GAMES[((slot % 4) + 4) % 4]!;
  const home = Math.floor(chance('home') * TEAMS.length);
  const away = (home + 1 + Math.floor(chance('away') * (TEAMS.length - 1))) % TEAMS.length;
  /** How often the home side takes a point. */
  const strength = 0.4 + chance('strength') * 0.2;
  const startsAt = new Date(slot * SLOT_MS);
  const event = {
    // Part of the seed is in the ID, so that a new seed cannot change a known event.
    externalId: `simulated:${seedId(seed)}:${slot}`,
    game,
    tournament: TOURNAMENT,
    home: TEAMS[home]!,
    away: TEAMS[away]!,
    bestOf: BEST_OF,
    startsAt,
    clock: null,
  };
  if (now < startsAt) return { ...event, status: 'UPCOMING', maps: [], suspended: false };

  const maps: MapScore[] = [];
  let clock = startsAt.getTime();
  while (!winnerOf({ maps, bestOf: BEST_OF })) {
    const map: MapScore = { home: 0, away: 0, winner: null };
    maps.push(map);
    while (!map.winner) {
      clock += POINT_MS;
      const target = TARGETS[game];
      if (clock > now.getTime()) {
        // The next point can decide the map.
        const suspended = Math.max(map.home, map.away) === target - 1;
        return { ...event, status: 'LIVE', maps, suspended };
      }
      const side: Outcome =
        chance(`${maps.length} ${map.home} ${map.away}`) < strength ? 'HOME' : 'AWAY';
      if (side === 'HOME') map.home++;
      else map.away++;
      if (map.home === target || map.away === target) map.winner = side;
    }
    if (winnerOf({ maps, bestOf: BEST_OF })) break;
    const sinceEnd = now.getTime() - clock;
    if (sinceEnd < BREAK_MS) {
      return { ...event, status: 'LIVE', maps, suspended: sinceEnd < PAUSE_MS };
    }
    clock += BREAK_MS;
  }
  return { ...event, status: 'FINISHED', maps, suspended: false };
}
