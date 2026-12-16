import {
  apiErrorSchema,
  matchViewSchema,
  roomSchema,
  TEST_MONEY_GRANT,
  walletEntryPageSchema,
  walletSchema,
  type Choice,
  type ErrorCode,
  type RoomResponse,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WalletService } from '../src/modules/wallet/application/wallet.service.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const STAKE = 100_000;

describe('stakes and the wallet', () => {
  let app: TestApp;
  /** A second API instance on the same database and Redis. */
  let other: TestApp;
  let ada: SignedInUser, tunde: SignedInUser, chidi: SignedInUser;
  let room: RoomResponse;

  beforeAll(async () => {
    app = await startTestApp();
    other = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    chidi = await createSignedInUser(app, 'chidi');
    room = await createRoom();
  });
  afterEach(expectSoundLedger);
  afterAll(async () => {
    await app.close();
    await other.close();
  });

  async function createRoom(): Promise<RoomResponse> {
    const created = roomSchema.parse((await ada.post('/rooms', { name: 'Table' })).body);
    for (const friend of [tunde, chidi]) {
      await friend.post('/rooms/joins', { token: created.invite!.token }).expect(200);
    }
    return created;
  }

  /** Nothing appeared or disappeared, and every balance matches its entries. */
  async function expectSoundLedger() {
    const accounts = await app.database.ledgerAccount.findMany({ include: { entries: true } });
    for (const { balance, entries } of accounts) {
      expect(balance).toBe(entries.reduce((sum, { amount }) => sum + amount, 0n));
    }
    expect(accounts.reduce((sum, { balance }) => sum + balance, 0n)).toBe(0n);
  }
  const potBalances = async () =>
    (await app.database.ledgerAccount.findMany({ where: { kind: 'POT' } })).map(({ balance }) =>
      Number(balance),
    );
  const walletOf = async (user: SignedInUser) => {
    const { available, staked } = walletSchema.parse((await user.get('/wallet').expect(200)).body);
    return [available, staked];
  };

  const open = (
    opener: SignedInUser,
    opponents: SignedInUser[],
    terms: object = { stake: STAKE },
    inRoom = room,
  ) =>
    opener.post(`/rooms/${inRoom.id}/matches`, {
      totalRounds: 3,
      playerIds: opponents.map(({ id }) => id),
      ...terms,
    });
  const matchOf = (response: Response) => matchViewSchema.parse(response.body).match!;
  const respond = (user: SignedInUser, id: string, accept = true) =>
    user.post(`/matches/${id}/responses`, { accept });
  async function started(terms?: object): Promise<string> {
    const { id } = matchOf(await open(ada, [tunde, chidi], terms).expect(201));
    await respond(tunde, id).expect(200);
    await respond(chidi, id).expect(200);
    await ada.post(`/matches/${id}/start`).expect(200);
    return id;
  }
  async function round(id: string, turn: number, choices: [Choice, Choice, Choice]) {
    const players = [ada, tunde, chidi];
    await Promise.all(
      players.map((player, index) =>
        player.post(`/matches/${id}/choices`, { turn, choice: choices[index] }).expect(200),
      ),
    );
  }
  const runOutOfTime = (id: string) =>
    app.database.match.update({ where: { id }, data: { dueAt: new Date(Date.now() - 1) } });

  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  }

  it('gives every player test money once', async () => {
    await Promise.all(Array.from({ length: 5 }, () => ada.get('/wallet').expect(200)));
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT, 0]);
    expectError(await ada.post('/wallet/top-ups'), 409, 'TOP_UP_NOT_NEEDED');
    await app.http().get('/wallet').expect(401);
  });

  it('holds stakes on acceptance and pays each place its share', async () => {
    const id = await started({ stake: STAKE, prizeSplit: [60, 30, 10] });
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT - STAKE, STAKE]);
    expect(await potBalances()).toEqual([3 * STAKE]);

    // Ada beats both, then Tunde beats Chidi while Ada beats Tunde.
    await round(id, 1, ['ROCK', 'SCISSORS', 'SCISSORS']);
    await round(id, 2, ['ROCK', 'SCISSORS', 'SCISSORS']);
    await round(id, 3, ['PAPER', 'ROCK', 'SCISSORS']);

    const { match } = matchViewSchema.parse(
      (await chidi.get(`/rooms/${room.id}/matches/latest`)).body,
    );
    expect(match).toMatchObject({ status: 'FINISHED', winnerId: ada.id, pot: 3 * STAKE });
    const prizes = new Map(match!.players.map((player) => [player.id, player.prize]));
    // Tunde and Chidi tie for second, so they share 40%.
    expect([ada, tunde, chidi].map((user) => prizes.get(user.id))).toEqual([
      180_000, 60_000, 60_000,
    ]);
    expect(await potBalances()).toEqual([0]);
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT + 80_000, 0]);
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT - 40_000, 0]);

    const { entries } = walletEntryPageSchema.parse((await ada.get('/wallet/entries')).body);
    expect(entries.map(({ kind, amount }) => [kind, amount])).toEqual([
      ['PRIZE', 180_000],
      ['STAKE', -STAKE],
      ['GRANT', TEST_MONEY_GRANT],
    ]);
  });

  it('returns stakes when someone withdraws, and when a match is cancelled or expires', async () => {
    const first = matchOf(await open(ada, [tunde, chidi]).expect(201)).id;
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT - STAKE, STAKE]);
    await respond(tunde, first).expect(200);
    await respond(tunde, first).expect(200);
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT - STAKE, STAKE]);
    await respond(tunde, first, false).expect(200);
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT, 0]);
    await respond(tunde, first).expect(200);
    await ada.delete(`/matches/${first}`).expect(200);
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT, 0]);
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT, 0]);

    const second = matchOf(await open(ada, [tunde]).expect(201)).id;
    await runOutOfTime(second);
    await vi.waitFor(async () => expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT, 0]), 5_000);

    // Two rounds in which nobody chose.
    const third = await started();
    const thirdMatch = () => app.database.match.findUniqueOrThrow({ where: { id: third } });
    const { version } = await thirdMatch();
    await runOutOfTime(third);
    await vi.waitFor(async () => expect((await thirdMatch()).version).toBe(version + 1), 5_000);
    expect(await walletOf(chidi)).toEqual([TEST_MONEY_GRANT - STAKE, STAKE]);
    await runOutOfTime(third);
    await vi.waitFor(async () => expect((await thirdMatch()).status).toBe('CANCELLED'), 5_000);
    expect(await walletOf(chidi)).toEqual([TEST_MONEY_GRANT, 0]);
    expect(await potBalances()).toEqual([0, 0, 0]);
  });

  it('pays once when two API instances end the same match at the same moment', async () => {
    const id = await started();
    await round(id, 1, ['ROCK', 'SCISSORS', 'SCISSORS']);
    await round(id, 2, ['ROCK', 'SCISSORS', 'SCISSORS']);
    await ada.post(`/matches/${id}/choices`, { turn: 3, choice: 'ROCK' }).expect(200);
    await runOutOfTime(id);
    await vi.waitFor(async () => expect(await potBalances()).toEqual([0]), 5_000);
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT + 2 * STAKE, 0]);
    expect(await app.database.ledgerTransaction.count({ where: { kind: 'PRIZE' } })).toBe(1);
  });

  it('never lets a player stake the same money twice', async () => {
    const rooms = [room, await createRoom(), await createRoom()];
    const most = { stake: 600_000 };
    const responses = await Promise.all(rooms.map((inRoom) => open(tunde, [ada], most, inRoom)));
    expect(responses.map(({ status }) => status).toSorted()).toEqual([201, 409, 409]);
    for (const response of responses) {
      if (response.status === 409) expectError(response, 409, 'INSUFFICIENT_FUNDS');
    }
    expect(await walletOf(tunde)).toEqual([TEST_MONEY_GRANT - 600_000, 600_000]);
    // A refused stake leaves no match behind.
    expect(await app.database.match.count()).toBe(1);
  });

  it('refuses to accept or start without the money or the players', async () => {
    const rich = matchOf(await open(ada, [tunde, chidi], { stake: TEST_MONEY_GRANT })).id;
    const elsewhere = await createRoom();
    await open(tunde, [ada], { stake: STAKE }, elsewhere).expect(201);
    expectError(await respond(tunde, rich), 409, 'INSUFFICIENT_FUNDS');
    const player = await app.database.matchPlayer.findFirstOrThrow({
      where: { matchId: rich, userId: tunde.id },
    });
    expect(player.status).toBe('INVITED');
    await ada.delete(`/matches/${rich}`).expect(200);

    const three = { stake: STAKE, prizeSplit: [50, 30, 20] };
    const { id } = matchOf(await open(ada, [tunde, chidi], three).expect(201));
    await respond(chidi, id).expect(200);
    expectError(await ada.post(`/matches/${id}/start`), 409, 'NOT_ENOUGH_PLAYERS');
  });

  it('rejects terms that are out of range or leave money without an owner', async () => {
    for (const terms of [
      { stake: -100 },
      { stake: 1 },
      { stake: 10_000.5 },
      { stake: 10_000_001 },
      { stake: STAKE, prizeSplit: [40, 20, 10] },
      { stake: STAKE, prizeSplit: [40, 30, 30] },
    ]) {
      expectError(await open(ada, [tunde], terms), 400, 'VALIDATION_FAILED');
    }
  });

  it('changes neither the match nor the money if paying fails', async () => {
    const wallet = app.get(WalletService);
    const { id } = matchOf(await open(ada, [tunde]).expect(201));
    const spy = vi.spyOn(wallet, 'payOut').mockRejectedValueOnce(new Error('broken'));
    await ada.delete(`/matches/${id}`).expect(500);
    expect((await app.database.match.findUniqueOrThrow({ where: { id } })).status).toBe('INVITING');
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT - STAKE, STAKE]);
    spy.mockRestore();
    await ada.delete(`/matches/${id}`).expect(200);
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT, 0]);
  });

  it('refuses an unbalanced transaction in the database itself', async () => {
    await walletOf(ada);
    const account = await app.database.ledgerAccount.findFirstOrThrow({
      where: { ownerId: ada.id },
    });
    await expect(
      app.database.ledgerTransaction.create({
        data: {
          kind: 'GRANT',
          key: 'forged',
          entries: { create: { accountId: account.id, amount: 5n } },
        },
      }),
    ).rejects.toThrow(/unbalanced/);
    const entry = await app.database.ledgerEntry.findFirstOrThrow({
      where: { accountId: account.id },
    });
    await expect(app.database.ledgerEntry.delete({ where: { id: entry.id } })).rejects.toThrow(
      /unbalanced/,
    );
    // Moving an entry leaves the transaction it came from unbalanced.
    const empty = await app.database.ledgerTransaction.create({
      data: { kind: 'GRANT', key: 'empty' },
    });
    await expect(
      app.database.ledgerEntry.update({
        where: { id: entry.id },
        data: { transactionId: empty.id },
      }),
    ).rejects.toThrow(/unbalanced/);
    await expect(
      app.database.ledgerAccount.update({ where: { id: account.id }, data: { balance: -1n } }),
    ).rejects.toThrow();
  });

  it('gives one top-up to a player who is almost out of money', async () => {
    await open(ada, [tunde], { stake: TEST_MONEY_GRANT }).expect(201);
    const responses = await Promise.all(
      Array.from({ length: 4 }, () => ada.post('/wallet/top-ups')),
    );
    expect(responses.map(({ status }) => status).toSorted()).toEqual([200, 409, 409, 409]);
    expect(await walletOf(ada)).toEqual([TEST_MONEY_GRANT, TEST_MONEY_GRANT]);
  });
});
