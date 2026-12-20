import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RedisService } from '../src/infrastructure/redis/redis.service.js';
import {
  fixtureSchema,
  toFeedEvent,
  type Fixture,
} from '../src/modules/esports/infrastructure/sportmonks/fixture.js';
import { SportmonksFeed } from '../src/modules/esports/infrastructure/sportmonks/sportmonks-feed.js';
import { UnclaimedEvents } from '../src/modules/esports/infrastructure/unclaimed-events.js';
import { startTestApp, type TestApp } from './support/test-app.js';

// Shaped like Sportmonks' answers, with invented clubs.
const KICK_OFF = Date.UTC(2026, 11, 19, 15) / 1000;
const goals = (description: string, home: number, away: number) => [
  { description, score: { goals: home, participant: 'home' } },
  { description, score: { goals: away, participant: 'away' } },
];
const period = (sortOrder: number, minutes: number, ticking = true) => ({
  sort_order: sortOrder,
  ticking,
  counts_from: sortOrder === 1 ? 0 : 45,
  period_length: 45,
  minutes,
});
function fixture(state: string, extra: Partial<Fixture> = {}): Fixture {
  return fixtureSchema.parse({
    id: 1001,
    starting_at_timestamp: KICK_OFF,
    state: { developer_name: state },
    league: { name: 'Test League' },
    participants: [
      { name: 'Away Town', meta: { location: 'away' } },
      { name: 'Home United', meta: { location: 'home' } },
    ],
    ...extra,
  });
}

describe('Sportmonks fixtures', () => {
  it('reads a fixture before kick-off', () => {
    expect(toFeedEvent(fixture('NS'))).toEqual({
      externalId: 'sportmonks:1001',
      game: 'FOOTBALL',
      tournament: 'Test League',
      home: 'Home United',
      away: 'Away Town',
      bestOf: 1,
      startsAt: new Date(KICK_OFF * 1000),
      status: 'UPCOMING',
      suspended: false,
      maps: [],
      clock: null,
    });
  });

  it('reads the score, the minute, added time and half-time', () => {
    const live = toFeedEvent(
      fixture('INPLAY_1ST_HALF', { scores: goals('CURRENT', 1, 0), periods: [period(1, 31)] }),
    );
    expect(live).toMatchObject({
      status: 'LIVE',
      suspended: false,
      maps: [{ home: 1, away: 0, winner: null }],
      clock: { minute: 32, added: 0, isBreak: false },
    });
    const added = toFeedEvent(fixture('INPLAY_1ST_HALF', { periods: [period(1, 46)] }));
    expect(added?.clock).toEqual({ minute: 45, added: 2, isBreak: false });
    const halfTime = toFeedEvent(fixture('HT', { periods: [period(1, 47, false)] }));
    expect(halfTime?.clock).toEqual({ minute: 45, added: 0, isBreak: true });
    const second = toFeedEvent(
      fixture('INPLAY_2ND_HALF', { periods: [period(1, 47, false), period(2, 45)] }),
    );
    expect(second?.clock).toEqual({ minute: 46, added: 0, isBreak: false });
  });

  it('settles on the score after 90 minutes, not after extra time', () => {
    const scores = [...goals('2ND_HALF', 1, 1), ...goals('CURRENT', 2, 1)];
    expect(toFeedEvent(fixture('AET', { scores }))).toMatchObject({
      status: 'FINISHED',
      maps: [{ home: 1, away: 1 }],
      clock: { minute: 90, added: 0, isBreak: false },
    });
    expect(toFeedEvent(fixture('INPLAY_ET', { scores }))).toMatchObject({
      status: 'LIVE',
      suspended: true,
      maps: [{ home: 1, away: 1 }],
    });
    expect(toFeedEvent(fixture('FT', { scores: goals('CURRENT', 3, 0) }))?.maps).toEqual([
      { home: 3, away: 0, winner: null },
    ]);
  });

  it('cancels matches that are not played, and stops betting in states it does not know', () => {
    for (const state of ['POSTPONED', 'ABANDONED', 'AWARDED', 'CANCELLED']) {
      expect(toFeedEvent(fixture(state))?.status).toBe('CANCELLED');
    }
    for (const state of ['SUSPENDED', 'INTERRUPTED', 'SOMETHING_NEW']) {
      expect(toFeedEvent(fixture(state))).toMatchObject({ status: 'LIVE', suspended: true });
    }
    expect(toFeedEvent(fixture('NS', { participants: [] }))).toBeNull();
  });
});

describe('the Sportmonks feed', () => {
  let app: TestApp;
  let redis: RedisService;
  let calls: string[];
  let answers: (() => Response)[];

  const fakeFetch = ((url: URL, init: RequestInit) => {
    calls.push(`${url.pathname}?page=${url.searchParams.get('page')}`);
    // The token goes in a header, never in the address.
    expect(url.search).not.toContain('token');
    expect(new Headers(init.headers).get('Authorization')).toBe('test-token');
    return Promise.resolve((answers.shift() ?? ok)());
  }) as unknown as typeof fetch;
  const json = (status: number, body: unknown) => () =>
    new Response(JSON.stringify(body), { status });
  const page = (fixtures: unknown[], hasMore = false) =>
    json(200, { data: fixtures, pagination: { has_more: hasMore } });
  const ok = page([fixture('NS')]);
  const at = (seconds: number) => new Date(KICK_OFF * 1000 - 3_600_000 + seconds * 1000);
  const feed = () => new SportmonksFeed('test-token', redis, fakeFetch);

  beforeAll(async () => {
    app = await startTestApp();
    redis = app.get(RedisService);
  });
  afterAll(() => app.close());
  beforeEach(async () => {
    await app.reset();
    calls = [];
    answers = [];
  });

  it('asks once for every server, and again only when it is due', async () => {
    const [a, b] = [feed(), feed()];
    expect(await a.read(at(0), [])).toHaveLength(1);
    expect(await b.read(at(1), [])).toHaveLength(1);
    expect(calls).toHaveLength(1);
    // An hour before kick-off, five minutes apart.
    await b.read(at(240), []);
    expect(calls).toHaveLength(1);
    await b.read(at(300), []);
    expect(calls).toHaveLength(2);
    // Within the quarter-hour before kick-off, every 30 seconds.
    await a.read(at(2_700), []);
    await a.read(at(2_729), []);
    await a.read(at(2_730), []);
    expect(calls).toHaveLength(4);
  });

  it('reads every page, and looks up unfinished matches that left the days it reads', async () => {
    answers = [page([fixture('NS')], true), page([{ ...fixture('NS'), id: 1002 }]), ok];
    const old = { externalId: 'sportmonks:77', startsAt: at(0) } as never;
    const other = { externalId: 'other:x:1', startsAt: at(0) } as never;
    const events = await feed().read(at(0), [old, other]);
    expect(events.map(({ externalId }) => externalId)).toEqual([
      'sportmonks:1001',
      'sportmonks:1002',
      'sportmonks:1001',
    ]);
    expect(calls).toEqual([
      expect.stringMatching(/\/fixtures\/between\/.+\?page=1$/),
      expect.stringMatching(/\/fixtures\/between\/.+\?page=2$/),
      '/v3/football/fixtures/multi/77?page=1',
    ]);
  });

  it('waits after an error, and reports nothing once what it has is too old', async () => {
    const reader = feed();
    // A quarter of an hour before kick-off, when it asks every 30 seconds.
    expect(await reader.read(at(2_700), [])).toHaveLength(1);
    answers = [json(429, { message: 'Too many', rate_limit: { resets_in_seconds: 600 } })];
    expect(await reader.read(at(2_730), [])).toHaveLength(1);
    // Sportmonks said when to come back.
    await reader.read(at(2_800), []);
    expect(calls).toHaveLength(2);
    // Two minutes after the last answer, old odds would be dangerous.
    expect(await reader.read(at(2_900), [])).toEqual([]);
    expect(await reader.read(at(3_330), [])).toHaveLength(1);
    expect(calls).toHaveLength(3);
  });

  it('keeps reporting between quiet reads, so that pre-match betting stays open', async () => {
    const reader = feed();
    expect(await reader.read(at(0), [])).toHaveLength(1);
    for (const second of [120, 200, 299]) expect(await reader.read(at(second), [])).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  it('looks up old unfinished matches in turns, so that none is left out', async () => {
    const old = Array.from({ length: 30 }, (_, index) => ({
      externalId: `sportmonks:${100 + index}`,
      startsAt: at(0),
    })) as never[];
    const ids = () => calls.at(-1)!.split('/multi/')[1]!.split('?')[0]!.split(',');
    await feed().read(at(0), old);
    expect(ids()).toHaveLength(25);
    await feed().read(at(300), old);
    expect(ids()).toEqual(['125', '126', '127', '128', '129', '100', ...ids().slice(6)]);
    expect(ids()).toHaveLength(25);
  });

  it('cancels matches that no feed reports any more, once they would long have ended', async () => {
    const now = new Date();
    const event = (externalId: string, hoursAgo: number) =>
      ({
        externalId,
        game: 'FOOTBALL',
        startsAt: new Date(now.getTime() - hoursAgo * 3_600_000),
        maps: [],
        clock: null,
        markets: [],
      }) as never;
    const unfinished = [
      event('sportmonks:7', 7),
      event('sportmonks:1', 1),
      event('simulated:a:1', 7),
    ];
    // Without a token, nothing reports them.
    const alone = await new UnclaimedEvents(() => false).read(now, unfinished);
    expect(alone).toEqual([
      expect.objectContaining({ externalId: 'sportmonks:7', status: 'CANCELLED' }),
      expect.objectContaining({ externalId: 'simulated:a:1', status: 'CANCELLED' }),
    ]);
    // Beside the Sportmonks feed, it leaves its matches to that feed.
    const beside = await new UnclaimedEvents((id) => id.startsWith('sportmonks:')).read(
      now,
      unfinished,
    );
    expect(beside.map(({ externalId }) => externalId)).toEqual(['simulated:a:1']);
    expect(await new UnclaimedEvents(() => false).read(now, [])).toEqual([]);
  });

  it('leaves out a fixture it cannot read, and keeps the others', async () => {
    answers = [page([{ id: 'broken' }, fixture('NS')])];
    expect(await feed().read(at(0), [])).toHaveLength(1);
  });
});
