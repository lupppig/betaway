import {
  joinedGameSchema,
  PROFIT_PERIODS,
  profitSchema,
  type ProfitPeriod,
  type ProfitResponse,
} from '@betaway/contracts';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { EventsService } from '../src/modules/esports/application/events.service.js';
import type { FeedEvent } from '../src/modules/esports/domain/event.js';
import { WalletService } from '../src/modules/wallet/application/wallet.service.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const NONE = {
  count: 0,
  won: 0,
  staked: 0,
  profit: 0,
  biggestWin: null,
  biggestLoss: null,
  previousProfit: null,
  allTimeProfit: 0,
  games: [],
};

describe('profit and loss', () => {
  let app: TestApp;
  let ada: SignedInUser, tunde: SignedInUser;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
  });
  afterAll(() => app.close());

  const profit = async (user: SignedInUser, period?: ProfitPeriod): Promise<ProfitResponse> =>
    profitSchema.parse(
      (await user.get(period ? `/profit?period=${period}` : '/profit').expect(200)).body,
    );

  /** Starts a game of chess that Ada posted and Tunde took. */
  async function chess(stake: number): Promise<{ id: string; roomId: string }> {
    const terms = { game: 'CHESS', clockMinutes: 5, stake };
    const { roomId } = joinedGameSchema.parse(
      (await ada.post('/lobby/challenges', terms).expect(201)).body,
    );
    const { id } = await app.database.match.findFirstOrThrow({ where: { roomId } });
    await tunde.post(`/lobby/challenges/${id}/seats`).expect(200);
    return { id, roomId };
  }

  it('needs a session', async () => {
    await app.http().get('/profit').expect(401);
  });

  it('counts a game when it ends, for the winner and the loser', async () => {
    expect(await profit(ada)).toMatchObject(NONE);
    const { id } = await chess(50_000);
    // A stake in escrow is neither won nor lost.
    expect(await profit(ada)).toMatchObject(NONE);

    await tunde.post(`/matches/${id}/resignations`).expect(200);
    const won = await profit(ada);
    expect(won).toMatchObject({ count: 1, won: 1, staked: 50_000, profit: 50_000 });
    expect(won).toMatchObject({ biggestWin: 50_000, biggestLoss: null, allTimeProfit: 50_000 });
    expect(won.games).toEqual([
      { game: 'CHESS', count: 1, won: 1, staked: 50_000, profit: 50_000 },
    ]);
    expect(won.steps.at(-1)).toMatchObject({ count: 1, profit: 50_000 });
    const lost = await profit(tunde);
    expect(lost).toMatchObject({ count: 1, won: 0, staked: 50_000, profit: -50_000 });
    expect(lost).toMatchObject({ biggestWin: null, biggestLoss: -50_000 });
  });

  it('puts each result in the step and the period when it was decided', async () => {
    const hour = 3_600_000;
    // Decided this many hours ago, with what Ada won or lost.
    for (const [hours, amount] of [
      [0.5, 100_000],
      [5.5, -40_000],
      [30, 20_000],
      [24 * 20, -10_000],
      [24 * 300, 70_000],
      [24 * 800, 10_000],
    ] as const) {
      const { id } = await chess(Math.abs(amount));
      await (amount > 0 ? tunde : ada).post(`/matches/${id}/resignations`).expect(200);
      await app.database.ledgerTransaction.updateMany({
        where: { potId: id },
        data: { createdAt: new Date(Date.now() - hours * hour) },
      });
    }

    const day = await profit(ada, 'day');
    expect(day).toMatchObject({ count: 2, won: 1, staked: 140_000, profit: 60_000 });
    expect(day).toMatchObject({
      biggestWin: 100_000,
      biggestLoss: -40_000,
      previousProfit: 20_000,
    });
    expect(day.steps.flatMap(({ profit }, index) => (profit ? [[index, profit]] : []))).toEqual([
      [18, -40_000],
      [23, 100_000],
    ]);
    expect(await profit(ada, 'week')).toMatchObject({ profit: 80_000, previousProfit: null });
    expect(await profit(ada, 'month')).toMatchObject({ profit: 70_000, previousProfit: null });
    expect(await profit(ada, 'year')).toMatchObject({ profit: 140_000, previousProfit: null });
    for (const period of ['day', 'week', 'month', 'year'] as const) {
      const { steps, allTimeProfit, ...totals } = await profit(ada, period);
      expect(allTimeProfit).toBe(150_000);
      expect(steps).toHaveLength(PROFIT_PERIODS[period].steps);
      expect(steps.reduce((sum, step) => sum + step.profit, 0)).toBe(totals.profit);
    }
    await ada.get('/profit?period=decade').expect(400);
  });

  it('leaves out draws, cancelled challenges and money paid in', async () => {
    const { id } = await chess(50_000);
    await ada.post(`/matches/${id}/draw-offers`).expect(200);
    await tunde.post(`/matches/${id}/draw-offers`).expect(200);
    const terms = { game: 'CHESS', clockMinutes: 5, stake: 30_000 };
    const { roomId } = joinedGameSchema.parse(
      (await ada.post('/lobby/challenges', terms).expect(201)).body,
    );
    const open = await app.database.match.findFirstOrThrow({ where: { roomId } });
    await ada.delete(`/matches/${open.id}`).expect(200);
    await app.get(WalletService).deposit(randomUUID(), ada.id, 70_000n);
    expect(await profit(ada)).toMatchObject(NONE);
  });

  it('keeps a result after its match is deleted', async () => {
    const { id, roomId } = await chess(50_000);
    await tunde.post(`/matches/${id}/resignations`).expect(200);
    await app.database.room.delete({ where: { id: roomId } });
    expect(await profit(ada)).toMatchObject({ profit: 50_000, games: [{ game: null }] });
  });

  it('counts a market once, however many bets a player has in it', async () => {
    const event: FeedEvent = {
      externalId: 'test:event-1',
      game: 'CS2',
      tournament: 'Test Fixture Cup',
      home: 'Test Fixture Ember',
      away: 'Test Fixture Static',
      bestOf: 3,
      startsAt: new Date(Date.now() + 60_000),
      status: 'UPCOMING',
      maps: [],
      clock: null,
      suspended: false,
    };
    const report = async (change: Partial<FeedEvent>) => {
      app.feed.events = [{ ...event, ...change }];
      await app.get(EventsService).poll(new Date());
    };
    await report({});
    const market = await app.database.market.findFirstOrThrow({ where: { map: 0 } });
    const bet = (user: SignedInUser, outcome: string, price: number, stake: number) =>
      user
        .post(`/esports/markets/${market.id}/bets`, {
          clientId: randomUUID(),
          outcome,
          price,
          stake,
          keepOffer: true,
        })
        .expect(201);
    await bet(ada, 'HOME', 60, 60_000);
    await bet(tunde, 'AWAY', 40, 40_000);
    await bet(ada, 'HOME', 50, 50_000);
    await bet(tunde, 'AWAY', 50, 50_000);
    // Nobody takes this one, so it is returned and changes nothing.
    await bet(ada, 'HOME', 10, 10_000);
    expect(await profit(ada)).toMatchObject(NONE);

    const map = { home: 13, away: 4, winner: 'HOME' as const };
    await report({ status: 'FINISHED', maps: [map, map] });
    expect(await profit(ada)).toMatchObject({
      count: 1,
      profit: 90_000,
      games: [{ game: 'CS2', count: 1, won: 1, staked: 110_000, profit: 90_000 }],
    });
    expect(await profit(tunde)).toMatchObject({ count: 1, staked: 90_000, profit: -90_000 });
  });
});
