import {
  betsSchema,
  BETS_CHANGED,
  ESPORTS_EVENT,
  esportsEventSchema,
  esportsEventsSchema,
  FOLLOW_EVENT,
  walletEntryPageSchema,
  walletSchema,
  type BetResponse,
  type ErrorCode,
  type EsportsEventResponse,
  type MarketKind,
  type Outcome,
} from '@betaway/contracts';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EventsService } from '../src/modules/esports/application/events.service.js';
import type { FeedEvent, MapScore } from '../src/modules/esports/domain/event.js';
import { matchOffers } from '../src/modules/esports/domain/order-book.js';
import { SimulatedTraders } from '../src/modules/esports/infrastructure/simulated-traders.js';
import { simulateFootball } from '../src/modules/esports/infrastructure/simulated-football.js';
import { simulate } from '../src/modules/esports/infrastructure/simulated-esports-feed.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const START = 1_000_000;

describe('matching offers', () => {
  const offer = (orderId: string, price: number, open: number) => ({
    orderId,
    userId: orderId,
    price,
    open,
  });

  it('takes the best offers first, at their price', () => {
    const offers = [offer('a', 60, 50), offer('b', 55, 100), offer('c', 40, 100)];
    expect(matchOffers({ price: 45, shares: 120 }, offers)).toEqual({
      fills: [
        { offer: offers[0], shares: 50, price: 40 },
        { offer: offers[1], shares: 70, price: 45 },
      ],
      left: 0,
    });
    expect(matchOffers({ price: 45, shares: 500 }, offers).left).toBe(350);
    expect(matchOffers({ price: 39, shares: 500 }, offers).fills).toEqual([]);
  });
});

describe('the simulated feed', () => {
  const slot = 14_000_000;
  const at = (seconds: number) => new Date(slot * 120_000 + seconds * 1_000);

  it('plays every event to a result, and never changes what it has reported', () => {
    for (let index = 0; index < 40; index++) {
      let before = simulate('seed', slot + index, at(index * 120 - 1));
      expect(before).toMatchObject({ status: 'UPCOMING', maps: [] });
      for (let second = 0; before.status !== 'FINISHED'; second += 3) {
        // Must be shorter than the time the feed goes on reporting an event.
        expect(second).toBeLessThan(20 * 60);
        const next = simulate('seed', slot + index, at(index * 120 + second));
        const points = ({ maps }: FeedEvent) =>
          maps.reduce((sum, { home, away }) => sum + home + away, 0);
        expect(points(next)).toBeGreaterThanOrEqual(points(before));
        // Nobody could bet in the moment before a map was decided.
        const decided = ({ maps }: FeedEvent) => maps.filter(({ winner }) => winner).length;
        if (decided(next) > decided(before)) expect(before.suspended).toBe(true);
        before = next;
      }
      const wins = before.maps.map(({ winner }) => winner);
      const winner = wins.at(-1);
      expect(wins.filter((side) => side === winner)).toHaveLength(2);
    }
  });

  it('plays football to full time, and stops betting after each goal', () => {
    let goals = 0;
    for (let index = 0; index < 40; index++) {
      const kickOff = index * 120 + 60;
      let before = simulateFootball('seed', slot + index, at(kickOff - 1));
      expect(before).toMatchObject({ status: 'UPCOMING', maps: [], clock: null });
      let sawHalfTime = false;
      for (let second = 0; before.status !== 'FINISHED'; second += 1) {
        expect(second).toBeLessThan(20 * 60);
        const next = simulateFootball('seed', slot + index, at(kickOff + second));
        const total = ({ maps }: FeedEvent) => (maps[0]?.home ?? 0) + (maps[0]?.away ?? 0);
        expect(total(next)).toBeGreaterThanOrEqual(total(before));
        if (total(next) > total(before) && next.status === 'LIVE') {
          goals++;
          expect(next.suspended).toBe(true);
        }
        sawHalfTime ||= next.clock!.isBreak;
        before = next;
      }
      expect(sawHalfTime).toBe(true);
    }
    // About 2.7 in each match, as in real football.
    expect(goals).toBeGreaterThan(40 * 1.8);
    expect(goals).toBeLessThan(40 * 3.6);
  });

  it('gives another result for another seed', () => {
    const results = (seed: string) =>
      Array.from({ length: 20 }, (_, index) => simulate(seed, slot + index, at(10_000)).maps);
    expect(results('a')).toEqual(results('a'));
    expect(results('a')).not.toEqual(results('b'));
  });
});

describe('esports betting', () => {
  let app: TestApp;
  let other: TestApp;
  let ada: SignedInUser, tunde: SignedInUser, chidi: SignedInUser;

  beforeAll(async () => {
    app = await startTestApp();
    other = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    other.feed.events = [];
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    chidi = await createSignedInUser(app, 'chidi');
  });
  afterAll(async () => {
    await app.close();
    await other.close();
  });

  const map = (home: number, away: number, winner: Outcome | null = null): MapScore => ({
    home,
    away,
    winner,
  });
  /** Reports the event's new state, and waits until it is saved. */
  async function report(change: Partial<FeedEvent> = {}): Promise<EsportsEventResponse> {
    const [current] = app.feed.events;
    app.feed.events = [
      {
        externalId: 'simulated:event-1',
        game: 'CS2',
        tournament: 'Sample Cup',
        home: 'Ember',
        away: 'Static',
        bestOf: 3,
        startsAt: current?.startsAt ?? new Date(Date.now() + 60_000),
        status: 'UPCOMING',
        maps: [],
        clock: null,
        suspended: false,
        ...current,
        ...change,
      },
    ];
    await app.get(EventsService).poll(new Date());
    return event();
  }
  async function event(): Promise<EsportsEventResponse> {
    const lists = esportsEventsSchema.parse((await ada.get('/esports/events').expect(200)).body);
    return [...lists.live, ...lists.upcoming, ...lists.finished][0]!;
  }
  const bet = (
    user: SignedInUser,
    marketId: string,
    outcome: Outcome,
    price: number,
    stake: number,
    { keepOffer = true, clientId = randomUUID() }: { keepOffer?: boolean; clientId?: string } = {},
  ) =>
    user.post(`/esports/markets/${marketId}/bets`, { clientId, outcome, price, stake, keepOffer });
  const betsOf = async (user: SignedInUser): Promise<BetResponse[]> =>
    betsSchema.parse((await user.get('/esports/bets').expect(200)).body);
  const wallet = async (user: SignedInUser) =>
    walletSchema.parse((await user.get('/wallet').expect(200)).body);
  const expectError = (response: Response, status: number, code: ErrorCode) => {
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  };
  /** No money may appear, disappear or stay behind in a decided market. */
  async function expectSoundLedger(decided: string[] = []) {
    const { _sum } = await app.database.ledgerAccount.aggregate({ _sum: { balance: true } });
    expect(_sum.balance).toBe(0n);
    const pots = await app.database.ledgerAccount.findMany({ where: { kind: 'POT' } });
    for (const pot of pots) {
      expect(pot.balance).toBeGreaterThanOrEqual(0n);
      if (decided.includes(pot.ownerId)) expect(pot.balance).toBe(0n);
    }
  }

  it('matches two players at the offered odds, and pays the winner both stakes', async () => {
    const { markets } = await report();
    expect(markets.map(({ map: number }) => number)).toEqual([0, 1, 2, 3]);
    const winner = markets[0]!.id;

    // Ada backs Ember at 60, so anyone can have Static at 40.
    await bet(ada, winner, 'HOME', 60, 60_000).expect(201);
    expect((await event()).markets[0]!.available).toEqual({
      HOME: [],
      AWAY: [{ price: 40, shares: 1_000 }],
    });
    expect(await wallet(ada)).toMatchObject({ available: START - 60_000, staked: 60_000 });

    // Tunde would accept worse odds, and still gets the ones on offer.
    const placed = await bet(tunde, winner, 'AWAY', 50, 50_000).expect(201);
    expect(betsSchema.parse(placed.body)[0]).toMatchObject({
      matched: 40_000,
      pays: 100_000,
      offered: 0,
      status: 'OPEN',
    });
    expect(await wallet(tunde)).toMatchObject({ available: START - 40_000, staked: 40_000 });
    expect((await event()).markets[0]).toMatchObject({
      matched: 100_000,
      available: { HOME: [], AWAY: [] },
    });

    await report({ status: 'LIVE', maps: [map(13, 9, 'HOME'), map(13, 4, 'HOME')] });
    // Both maps are known, but the event's own winner waits until the event is over.
    expect((await event()).markets.map(({ status }) => status)).toEqual([
      'OPEN',
      'SETTLED',
      'SETTLED',
      'OPEN',
    ]);
    const final = await report({ status: 'FINISHED' });
    expect(final.markets.map(({ status }) => status)).toEqual([
      'SETTLED',
      'SETTLED',
      'SETTLED',
      'VOID',
    ]);
    expect(await wallet(ada)).toMatchObject({ available: START + 40_000, staked: 0 });
    expect(await wallet(tunde)).toMatchObject({ available: START - 40_000, staked: 0 });
    expect((await betsOf(ada))[0]).toMatchObject({ status: 'WON', matched: 60_000, pays: 100_000 });
    expect((await betsOf(tunde))[0]?.status).toBe('LOST');
    const { entries } = walletEntryPageSchema.parse((await ada.get('/wallet/entries')).body);
    expect(entries[0]).toMatchObject({ kind: 'WINNINGS', amount: 100_000 });
    await expectSoundLedger([winner]);
  });

  it('matches parts of an offer, and takes the best odds and the earliest offer first', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 10_000).expect(201); // 200 shares
    await bet(chidi, winner, 'HOME', 50, 10_000).expect(201); // 200 shares, later
    await bet(chidi, winner, 'HOME', 55, 11_000).expect(201); // 200 shares, better for AWAY

    await bet(tunde, winner, 'AWAY', 50, 15_000).expect(201); // 300 shares
    expect((await betsOf(tunde))[0]).toMatchObject({ matched: 200 * 45 + 100 * 50, pays: 30_000 });
    expect((await betsOf(ada))[0]).toMatchObject({ matched: 5_000, offered: 5_000 });
    const [first, second] = await betsOf(chidi);
    expect(first).toMatchObject({ price: 55, matched: 11_000, offered: 0 });
    expect(second).toMatchObject({ price: 50, matched: 0, offered: 10_000 });
    await expectSoundLedger();
  });

  it('drops or keeps the part that nobody takes', async () => {
    const winner = (await report()).markets[0]!.id;
    expectError(
      await bet(tunde, winner, 'AWAY', 50, 10_000, { keepOffer: false }),
      409,
      'ODDS_CHANGED',
    );
    expect(await betsOf(tunde)).toEqual([]);
    await bet(ada, winner, 'HOME', 50, 10_000).expect(201);
    await bet(tunde, winner, 'AWAY', 50, 30_000, { keepOffer: false }).expect(201);
    expect((await betsOf(tunde))[0]).toMatchObject({ matched: 10_000, offered: 0 });
    expect((await wallet(tunde)).available).toBe(START - 10_000);
    await bet(ada, winner, 'HOME', 50, 10_000).expect(201);
    await bet(tunde, winner, 'AWAY', 50, 30_000).expect(201);
    expect((await betsOf(tunde))[0]).toMatchObject({ matched: 10_000, offered: 20_000 });
  });

  it('returns only the unmatched part of a cancelled bet, and only to its owner', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 20_000).expect(201);
    await bet(tunde, winner, 'AWAY', 50, 10_000).expect(201);
    const { id } = (await betsOf(ada))[0]!;
    expectError(await tunde.delete(`/esports/bets/${id}/offer`), 404, 'BET_NOT_FOUND');
    const cancels = await Promise.all([1, 2, 3].map(() => ada.delete(`/esports/bets/${id}/offer`)));
    expect(cancels.map(({ status }) => status).toSorted()).toEqual([200, 409, 409]);
    expect(await wallet(ada)).toMatchObject({ available: START - 10_000, staked: 10_000 });
    expect((await event()).markets[0]!.available.AWAY).toEqual([]);
  });

  it('never lets a player bet against themselves', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 60, 10_000).expect(201);
    expectError(await bet(ada, winner, 'AWAY', 45, 10_000), 409, 'OWN_OFFER');
    // These odds do not meet, so both offers can wait for others.
    await bet(ada, winner, 'AWAY', 35, 10_000).expect(201);
  });

  it('places a repeated request once, and refuses more than the balance', async () => {
    const winner = (await report()).markets[0]!.id;
    const clientId = randomUUID();
    const sent = await Promise.all(
      [1, 2, 3, 4].map(() => bet(ada, winner, 'HOME', 50, 10_000, { clientId })),
    );
    for (const { status } of sent) expect(status).toBe(201);
    expect(await betsOf(ada)).toHaveLength(1);
    expect((await wallet(ada)).available).toBe(START - 10_000);

    // Each would fit alone, but together they do not.
    const large = await Promise.all(
      [1, 2, 3].map((number) => bet(tunde, winner, 'HOME', 40 + number, 600_000)),
    );
    expect(large.map(({ status }) => status).toSorted()).toEqual([201, 409, 409]);
    expectError(
      large.find(({ status }) => status === 409)!,
      409,
      'INSUFFICIENT_FUNDS',
    );
    await expectSoundLedger();
  });

  it('never sells an offer twice when many players take it at once', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 50_000).expect(201); // 1,000 shares
    // Far more than there are database connections.
    const takers = await Promise.all(
      Array.from({ length: 40 }, (_, index) => createSignedInUser(app, `taker${index}`)),
    );
    const sent = await Promise.all(
      takers.map((user) => bet(user, winner, 'AWAY', 50, 15_000, { keepOffer: false })),
    );
    expect(sent.filter(({ status }) => status === 201)).toHaveLength(4);
    for (const refused of sent.filter(({ status }) => status !== 201)) {
      expectError(refused, 409, 'ODDS_CHANGED');
    }
    const taken = (await Promise.all(takers.map(betsOf))).flat();
    expect(taken.reduce((sum, { matched }) => sum + matched, 0)).toBe(50_000);
    expect((await betsOf(ada))[0]).toMatchObject({ matched: 50_000, offered: 0 });
    await expectSoundLedger();
  }, 20_000);

  it('stops betting and ends open offers when the market is suspended', async () => {
    await report();
    const live = await report({ status: 'LIVE', maps: [map(0, 0)] });
    const winner = live.markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 20_000).expect(201);
    await bet(tunde, winner, 'AWAY', 50, 10_000).expect(201);

    const suspended = await report({ maps: [map(12, 4)], suspended: true });
    expect(suspended.markets[0]).toMatchObject({ status: 'SUSPENDED', matched: 20_000 });
    expect(suspended.markets[0]!.available.AWAY).toEqual([]);
    expect(await wallet(ada)).toMatchObject({ available: START - 10_000, staked: 10_000 });
    expectError(await bet(chidi, winner, 'HOME', 50, 10_000), 409, 'MARKET_CLOSED');

    // Only the decided map settles. The rest opens again.
    const open = await report({ maps: [map(13, 4, 'HOME')], suspended: false });
    expect(open.markets.map(({ status }) => status)).toEqual(['OPEN', 'SETTLED', 'OPEN', 'OPEN']);
    expectError(await bet(chidi, open.markets[1]!.id, 'HOME', 50, 10_000), 409, 'MARKET_CLOSED');
    await bet(chidi, winner, 'HOME', 50, 10_000).expect(201);
    await expectSoundLedger();
  });

  it('ends offers from before the event when it starts', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 20_000).expect(201);
    await report({ status: 'LIVE', maps: [map(0, 0)] });
    expect((await wallet(ada)).available).toBe(START);
    expect(await betsOf(ada)).toEqual([]);
  });

  it('returns every stake when an event is cancelled', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 60, 30_000).expect(201);
    await bet(tunde, winner, 'AWAY', 40, 10_000).expect(201);
    await report({ status: 'CANCELLED' });
    for (const user of [ada, tunde]) {
      expect(await wallet(user)).toEqual(expect.objectContaining({ available: START, staked: 0 }));
      expect((await betsOf(user))[0]?.status).toBe('VOID');
    }
    await expectSoundLedger([winner]);
  });

  it('settles once when several servers hear the result at the same time', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 20_000).expect(201);
    await bet(tunde, winner, 'AWAY', 50, 20_000).expect(201);
    const maps = [map(4, 13, 'AWAY'), map(2, 13, 'AWAY')];
    app.feed.events = [{ ...app.feed.events[0]!, status: 'FINISHED', maps }];
    other.feed.events = app.feed.events;
    await Promise.all(
      [app, other, app, other].map((server) => server.get(EventsService).poll(new Date())),
    );
    expect((await wallet(tunde)).available).toBe(START + 20_000);
    // A later report cannot change a result that has been paid.
    await report({ maps: [map(13, 0, 'HOME'), map(13, 0, 'HOME')] });
    expect((await event()).markets[0]?.result).toBe('AWAY');
    expect((await wallet(ada)).available).toBe(START - 20_000);
    await expectSoundLedger([winner]);
  });

  it('refuses bets when the feed goes silent, or the start has passed without news', async () => {
    const { id, markets } = await report({ status: 'LIVE', maps: [map(3, 3)] });
    const winner = markets[0]!.id;
    await app.database.esportsEvent.update({
      where: { id },
      data: { seenAt: new Date(Date.now() - 60_000) },
    });
    expect((await event()).markets[0]?.status).toBe('SUSPENDED');
    expectError(await bet(ada, winner, 'HOME', 50, 10_000), 409, 'MARKET_CLOSED');
    await report();
    await bet(ada, winner, 'HOME', 50, 10_000).expect(201);
    // The feed's own timer would otherwise report the event live again within a second.
    app.feed.events = [];
    await app.database.esportsEvent.update({
      where: { id },
      data: { status: 'UPCOMING', startsAt: new Date(Date.now() - 1_000), seenAt: new Date() },
    });
    expectError(await bet(ada, winner, 'HOME', 50, 10_000), 409, 'MARKET_CLOSED');
  });

  it('keeps bets and settlement apart when they arrive together', async () => {
    const winner = (await report()).markets[0]!.id;
    await bet(ada, winner, 'HOME', 50, 100_000).expect(201);
    const maps = [map(13, 4, 'HOME'), map(13, 2, 'HOME')];
    const results = await Promise.all([
      ...Array.from({ length: 6 }, () => bet(tunde, winner, 'AWAY', 50, 10_000)),
      report({ status: 'FINISHED', maps }).then(() => null),
      ...Array.from({ length: 6 }, () => bet(chidi, winner, 'AWAY', 50, 10_000)),
    ]);
    for (const response of results) {
      if (response) expect([201, 409]).toContain(response.status);
    }
    await expectSoundLedger([winner]);
    const balances = await Promise.all([ada, tunde, chidi].map(wallet));
    expect(balances.reduce((sum, { available }) => sum + available, 0)).toBe(3 * START);
    expect(balances.every(({ staked }) => staked === 0)).toBe(true);
  });

  it('has simulated traders that keep fair offers up to date, and can be bet against', async () => {
    const traders = app.get(SimulatedTraders);
    await report();
    await traders.trade();
    const [winner, first, second] = (await event()).markets;
    for (const market of [winner!, first!]) {
      const [home, away] = [market.available.HOME, market.available.AWAY];
      expect([home.length, away.length]).toEqual([2, 2]);
      // Both sides together cost a little more than they pay, so nobody has a sure win.
      expect(home[0]!.price + away[0]!.price).toBe(104);
    }
    expect(second!.available).toEqual({ HOME: [], AWAY: [] });

    // Nothing has changed, so nothing is placed again.
    const { version } = await event();
    await traders.trade();
    expect((await event()).version).toBe(version);

    const { price } = winner!.available.HOME[0]!;
    await bet(ada, winner!.id, 'HOME', price, 50_000, { keepOffer: false }).expect(201);
    await report({ status: 'LIVE', maps: [map(9, 1)] });
    await traders.trade();
    // The leader costs more now.
    expect((await event()).markets[0]!.available.HOME[0]!.price).toBeGreaterThan(price + 5);
    await report({ status: 'FINISHED', maps: [map(13, 1, 'HOME'), map(13, 1, 'HOME')] });
    expect((await betsOf(ada))[0]?.status).toBe('WON');
    await expectSoundLedger([winner!.id, first!.id]);
  });

  describe('on football', () => {
    const goals = (home: number, away: number) => ({ maps: [map(home, away)] });
    const time = (minute: number) => ({ minute, added: 0, isBreak: false });
    const football = { externalId: 'simulated:match-1', game: 'FOOTBALL', bestOf: 1 } as const;
    const marketOf = ({ markets }: EsportsEventResponse, kind: MarketKind) =>
      markets.find((market) => market.kind === kind)!;

    it('settles every question from the final score, and a draw beats both teams', async () => {
      const before = await report(football);
      expect(before.markets.map(({ kind }) => kind)).toEqual([
        'HOME_WIN',
        'DRAW',
        'AWAY_WIN',
        'OVER_2_5',
        'BOTH_SCORE',
      ]);
      const draw = marketOf(before, 'DRAW').id;
      const homeWin = marketOf(before, 'HOME_WIN').id;
      await bet(ada, draw, 'HOME', 25, 10_000).expect(201);
      await bet(tunde, draw, 'AWAY', 75, 30_000).expect(201);
      await bet(chidi, homeWin, 'HOME', 50, 20_000).expect(201);
      await bet(tunde, homeWin, 'AWAY', 50, 20_000).expect(201);

      const live = await report({ status: 'LIVE', ...goals(1, 2), clock: time(60) });
      expect(live.clock).toEqual(time(60));
      // Three goals are over 2.5, but one can still be taken back.
      expect(marketOf(live, 'OVER_2_5').status).toBe('OPEN');
      const over = await report({ status: 'FINISHED', ...goals(2, 2), clock: time(90) });
      expect(over.markets.map(({ status, result }) => [status, result])).toEqual([
        ['SETTLED', 'AWAY'],
        ['SETTLED', 'HOME'],
        ['SETTLED', 'AWAY'],
        ['SETTLED', 'HOME'],
        ['SETTLED', 'HOME'],
      ]);
      expect((await wallet(ada)).available).toBe(START + 30_000);
      expect((await wallet(tunde)).available).toBe(START - 30_000 + 20_000);
      expect((await wallet(chidi)).available).toBe(START - 20_000);
      expect((await betsOf(ada))[0]).toMatchObject({ kind: 'DRAW', status: 'WON' });
      await expectSoundLedger([draw, homeWin]);
    });

    it('ends offers when a goal suspends betting, and tells followers the time', async () => {
      const { markets, version } = await report({ ...football, status: 'LIVE', ...goals(0, 0) });
      await bet(ada, markets[0]!.id, 'HOME', 40, 20_000).expect(201);
      const later = await report({ clock: time(31) });
      expect(later.version).toBeGreaterThan(version);
      const goal = await report({ ...goals(1, 0), clock: time(32), suspended: true });
      expect(goal.markets.every(({ status }) => status === 'SUSPENDED')).toBe(true);
      expect((await wallet(ada)).available).toBe(START);
    });

    it('ends offers after a goal that no suspension reported', async () => {
      const { markets } = await report({ ...football, status: 'LIVE', ...goals(0, 0) });
      await bet(ada, markets[3]!.id, 'AWAY', 40, 20_000).expect(201);
      await report({ ...goals(0, 1), clock: time(40) });
      expect((await wallet(ada)).available).toBe(START);
      expect((await event()).markets[3]!.available.HOME).toEqual([]);
    });

    it('ignores a report older than one already applied', async () => {
      await report({ ...football, status: 'LIVE', ...goals(0, 0), clock: time(31) });
      const scored = await report({ ...goals(1, 0), clock: time(32), suspended: true });
      // Another server read the feed a moment earlier and is late.
      for (const late of [
        { ...goals(0, 0), clock: time(31) },
        { ...goals(0, 0), clock: time(32) },
        { ...goals(1, 0), clock: time(31) },
      ]) {
        expect(await report({ ...late, suspended: false })).toEqual(scored);
      }
      // A goal taken back later in the match is a correction, not a late report.
      const corrected = await report({ ...goals(0, 0), clock: time(34), suspended: false });
      expect(corrected.maps).toEqual([map(0, 0)]);
      expect(corrected.version).toBeGreaterThan(scored.version);
      const halfTime = await report({ clock: { minute: 45, added: 0, isBreak: true } });
      expect(await report({ clock: { minute: 45, added: 2, isBreak: false } })).toEqual(halfTime);
    });

    it('leaves matches that start much later to players', async () => {
      const later = new Date(Date.now() + 30 * 60_000);
      await report({ ...football, startsAt: new Date(Date.now() + 5 * 60_000) });
      const traders = app.get(SimulatedTraders);
      await traders.trade();
      expect(marketOf(await event(), 'DRAW').available.HOME).not.toEqual([]);
      // The match moved, and offers from before are withdrawn.
      await app.database.esportsEvent.updateMany({ data: { startsAt: later } });
      await traders.trade();
      const { markets } = await event();
      expect(
        markets.every(({ available }) => available.HOME.length + available.AWAY.length === 0),
      ).toBe(true);
    });

    it('leaves real matches to players', async () => {
      await report({ ...football, externalId: 'sportmonks:1' });
      await app.get(SimulatedTraders).trade();
      const { markets } = await event();
      expect(
        markets.every(({ available }) => available.HOME.length + available.AWAY.length === 0),
      ).toBe(true);
    });

    it('has simulated traders whose odds follow the score and the time', async () => {
      const traders = app.get(SimulatedTraders);
      const price = (event: EsportsEventResponse, kind: MarketKind) =>
        marketOf(event, kind).available.HOME[0]?.price;
      await report(football);
      await traders.trade();
      const before = await event();
      const [home, draw, away] = (['HOME_WIN', 'DRAW', 'AWAY_WIN'] as const).map((kind) =>
        price(before, kind)!,
      );
      // The three results together cost a little more than they pay.
      expect(home! + draw! + away!).toBeGreaterThan(100);
      expect(home! + draw! + away!).toBeLessThan(112);

      await report({ status: 'LIVE', ...goals(1, 0), clock: time(70) });
      await traders.trade();
      const leading = await event();
      expect(price(leading, 'HOME_WIN')).toBeGreaterThan(home! + 15);
      expect(price(leading, 'AWAY_WIN')).toBeUndefined();
      await report({ status: 'FINISHED', ...goals(1, 0), clock: time(90) });
      await expectSoundLedger(before.markets.map(({ id }) => id));
    });
  });

  it('checks every input, and needs an account', async () => {
    const winner = (await report()).markets[0]!.id;
    for (const [price, stake] of [
      [0, 10_000],
      [100, 10_000],
      [50.5, 10_000],
      [50, 9_999],
      [50, 10_000_001],
    ]) {
      expectError(await bet(ada, winner, 'HOME', price!, stake!), 400, 'VALIDATION_FAILED');
    }
    expectError(await bet(ada, randomUUID(), 'HOME', 50, 10_000), 404, 'MARKET_NOT_FOUND');
    expectError(await ada.get(`/esports/events/${randomUUID()}`), 404, 'EVENT_NOT_FOUND');
    await app.http().get('/esports/bets').expect(401);
    await app.http().post(`/esports/markets/${winner}/bets`).expect(401);
    // Visitors can see the odds.
    await app.http().get('/esports/events').expect(200);
  });

  it('sends changes to followers, and tells only the players whose bets changed', async () => {
    const { id, markets } = await report();
    const { port } = new URL(await app.url());
    const follow = async (user: SignedInUser) => {
      const socket = io(`http://127.0.0.1:${port}`, {
        path: '/socket.io',
        addTrailingSlash: false,
        transports: ['websocket'],
        forceNew: true,
        extraHeaders: { origin: process.env.WEB_ORIGIN!, cookie: user.cookie },
      });
      const seen = { events: [] as EsportsEventResponse[], bets: 0, close: () => socket.close() };
      socket.on(ESPORTS_EVENT, (body) => seen.events.push(esportsEventSchema.parse(body)));
      socket.on(BETS_CHANGED, () => seen.bets++);
      await new Promise<void>((resolve) => socket.once('connect', resolve));
      expect(await socket.timeout(2_000).emitWithAck(FOLLOW_EVENT, { eventId: id })).toEqual({
        ok: true,
      });
      return seen;
    };
    const [adaSees, chidiSees] = await Promise.all([follow(ada), follow(chidi)]);
    await bet(ada, markets[0]!.id, 'HOME', 60, 10_000).expect(201);
    await bet(tunde, markets[0]!.id, 'AWAY', 40, 10_000).expect(201);
    await expect.poll(() => chidiSees.events.length).toBe(2);
    await expect.poll(() => adaSees.bets).toBe(2);
    expect(chidiSees.bets).toBe(0);
    // The public event must not say who bets.
    expect(JSON.stringify(chidiSees.events)).not.toContain(ada.id);
    adaSees.close();
    chidiSees.close();
  });
});
