import {
  challengeSchema,
  joinedGameSchema,
  lobbySchema,
  matchViewSchema,
  roomSchema,
  walletSchema,
  type ErrorCode,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const START = 1_000_000;
const CHESS = { game: 'CHESS', clockMinutes: 5, stake: 50_000 };

describe('the public lobby', () => {
  let app: TestApp;
  let ada: SignedInUser, tunde: SignedInUser, chidi: SignedInUser;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    chidi = await createSignedInUser(app, 'chidi');
  });
  afterAll(() => app.close());

  const post = async (user: SignedInUser, terms: object = CHESS) =>
    joinedGameSchema.parse((await user.post('/lobby/challenges', terms).expect(201)).body);
  const take = (user: SignedInUser, id: string) => user.post(`/lobby/challenges/${id}/seats`);
  const lobby = async () => lobbySchema.parse((await app.http().get('/lobby').expect(200)).body);
  const wallet = async (user: SignedInUser) =>
    walletSchema.parse((await user.get('/wallet').expect(200)).body);
  const match = async (user: SignedInUser, roomId: string) =>
    matchViewSchema.parse((await user.get(`/rooms/${roomId}/matches/latest`).expect(200)).body)
      .match!;
  const expectError = (response: Response, status: number, code: ErrorCode) => {
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  };
  async function expectSoundLedger() {
    const { _sum } = await app.database.ledgerAccount.aggregate({ _sum: { balance: true } });
    expect(_sum.balance ?? 0n).toBe(0n);
  }

  it('lets a stranger take a challenge, which starts at once with both stakes held', async () => {
    const { roomId, started } = await post(ada);
    expect(started).toBe(false);
    expect(await wallet(ada)).toMatchObject({ available: START - 50_000, staked: 50_000 });
    // Anyone can see it without an account.
    const [open] = (await lobby()).open;
    expect(open).toMatchObject({ game: 'CHESS', stake: 50_000, seats: 2, clockMinutes: 5 });
    // Strangers see an alias and a record, never who the player is.
    expect(open?.players).toEqual([{ id: ada.id, name: ada.alias, wins: 0, losses: 0 }]);

    expect((await take(tunde, open!.id).expect(200)).body).toEqual({ roomId, started: true });
    expect(await wallet(tunde)).toMatchObject({ available: START - 50_000, staked: 50_000 });
    const playing = await match(tunde, roomId);
    expect(playing).toMatchObject({ status: 'PLAYING', pot: 100_000 });
    expect(playing.players.map(({ name }) => name)).toEqual([ada.alias, tunde.alias]);
    expect(await lobby()).toMatchObject({ open: [], playing: [{ id: open!.id }] });

    await tunde.post(`/matches/${open!.id}/resignations`).expect(200);
    expect(await wallet(ada)).toMatchObject({ available: START + 50_000, staked: 0 });
    const [settled] = (await lobby()).settled;
    expect(settled).toMatchObject({ winnerId: ada.id });
    expect(settled?.players).toMatchObject([
      { id: ada.id, wins: 1, losses: 0 },
      { id: tunde.id, wins: 0, losses: 1 },
    ]);
    await expectSoundLedger();
  });

  it('matches equal terms by itself, and never a player with themselves', async () => {
    const { roomId } = await post(ada);
    expect((await post(ada)).roomId).not.toBe(roomId);
    expect((await post(tunde, { ...CHESS, stake: 60_000 })).started).toBe(false);
    expect((await post(tunde, { ...CHESS, clockMinutes: 3 })).started).toBe(false);
    // The oldest one first.
    expect(await post(tunde)).toEqual({ roomId, started: true });
    expect((await post(chidi, { ...CHESS, matchNow: false })).started).toBe(false);
  });

  it('gives a seat to only one of many who take it at once, and charges nobody else', async () => {
    const { roomId } = await post(ada);
    const [open] = (await lobby()).open;
    const users = await Promise.all(
      Array.from({ length: 12 }, (_, index) => createSignedInUser(app, `taker${index}`)),
    );
    const results = await Promise.all(users.map((user) => take(user, open!.id)));
    expect(results.filter(({ status }) => status === 200)).toHaveLength(1);
    for (const result of results.filter(({ status }) => status !== 200)) {
      expectError(result, 409, 'CHALLENGE_TAKEN');
    }
    const wallets = await Promise.all(users.map(wallet));
    expect(wallets.filter(({ available }) => available < START)).toHaveLength(1);
    // The others did not get into the room either.
    const room = roomSchema.parse((await ada.get(`/rooms/${roomId}`).expect(200)).body);
    expect(room.members).toHaveLength(2);
    await expectSoundLedger();
  });

  it('waits until every seat of a larger game is taken', async () => {
    const ludo = { game: 'LUDO', seats: 3, stake: 20_000 };
    const { roomId } = await post(ada, ludo);
    expect(await post(tunde, ludo)).toEqual({ roomId, started: false });
    const { id } = await match(ada, roomId);
    expectError(await ada.post(`/matches/${id}/start`), 409, 'NOT_ENOUGH_PLAYERS');
    expectError(await take(tunde, id), 409, 'ALREADY_PLAYED');

    // Someone who changes their mind gets their stake back and frees the seat.
    await tunde.post(`/matches/${id}/responses`, { accept: false }).expect(200);
    expect((await wallet(tunde)).available).toBe(START);
    expect((await match(ada, roomId)).status).toBe('INVITING');

    expect((await post(chidi, ludo)).started).toBe(false);
    expect((await take(tunde, id).expect(200)).body).toEqual({ roomId, started: true });
    expect((await match(ada, roomId)).pot).toBe(60_000);
    await expectSoundLedger();
  });

  it('returns the stake when the challenge is cancelled or nobody takes it', async () => {
    const { roomId } = await post(ada);
    const { id } = await match(ada, roomId);
    await ada.delete(`/matches/${id}`).expect(200);
    expect(await wallet(ada)).toMatchObject({ available: START, staked: 0 });
    expectError(await take(tunde, id), 409, 'CHALLENGE_TAKEN');

    const second = await match(ada, (await post(ada)).roomId);
    await app.database.match.update({ where: { id: second.id }, data: { dueAt: new Date(0) } });
    expectError(await take(tunde, second.id), 409, 'CHALLENGE_TAKEN');
    expect((await lobby()).open).toEqual([]);
    await expect.poll(async () => (await wallet(ada)).available, { timeout: 5_000 }).toBe(START);
    // Finished games do not fill the list of rooms.
    expect((await ada.get('/rooms').expect(200)).body).toEqual([]);
  });

  it('keeps a challenge by link out of the lobby, and shows it to anyone with the link', async () => {
    const byLink = { ...CHESS, audience: 'LINK' };
    const { roomId } = await post(ada, byLink);
    const { id, listed } = await match(ada, roomId);
    expect(listed).toBe(false);
    expect((await lobby()).open).toEqual([]);
    // Neither side is matched with a stranger who has the same terms.
    expect((await post(tunde)).started).toBe(false);
    expect((await post(chidi, byLink)).started).toBe(false);

    const open = async () =>
      challengeSchema.parse((await app.http().get(`/lobby/challenges/${id}`).expect(200)).body);
    const shown = await open();
    expect(shown).toMatchObject({ id, state: 'OPEN', stake: 50_000, winnerId: null });
    expect(shown.players.map((player) => player.id)).toEqual([ada.id]);
    expect(shown.remainingMs).toBeGreaterThan(55 * 60_000);

    await take(tunde, id).expect(200);
    expect(await open()).toMatchObject({ state: 'PLAYING', remainingMs: null });
    await tunde.post(`/matches/${id}/resignations`).expect(200);
    expect(await open()).toMatchObject({ state: 'FINISHED', winnerId: ada.id });
    expect(await lobby()).toMatchObject({ playing: [], settled: [] });
  });

  it('says when a shared challenge has closed, and never shows a private match', async () => {
    const { id } = await match(ada, (await post(ada, { ...CHESS, audience: 'LINK' })).roomId);
    await ada.delete(`/matches/${id}`).expect(200);
    expect((await app.http().get(`/lobby/challenges/${id}`)).body).toMatchObject({
      state: 'CLOSED',
    });

    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Private' })).body);
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    await ada.post(`/rooms/${room.id}/matches`, { ...CHESS, playerIds: [tunde.id] }).expect(201);
    const hidden = await match(ada, room.id);
    for (const unknown of [hidden.id, room.id, 'x']) {
      expectError(await app.http().get(`/lobby/challenges/${unknown}`), 404, 'MATCH_NOT_FOUND');
    }
  });

  it('checks the terms and the balance, and needs an account to stake', async () => {
    for (const terms of [
      { ...CHESS, stake: 9_999 },
      { ...CHESS, seats: 3 },
      { ...CHESS, clockMinutes: undefined },
      { ...CHESS, totalRounds: 3 },
      { game: 'LUDO', seats: 1, stake: 10_000 },
    ]) {
      expectError(await ada.post('/lobby/challenges', terms), 400, 'VALIDATION_FAILED');
    }
    expectError(
      await ada.post('/lobby/challenges', { ...CHESS, stake: START + 100 }),
      409,
      'INSUFFICIENT_FUNDS',
    );
    expect((await lobby()).open).toEqual([]);
    await app.http().post('/lobby/challenges').send(CHESS).expect(401);

    // A match in a private room is not for strangers.
    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Private' })).body);
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    await ada.post(`/rooms/${room.id}/matches`, { ...CHESS, playerIds: [tunde.id] }).expect(201);
    const { id } = await match(ada, room.id);
    expectError(await take(chidi, id), 404, 'MATCH_NOT_FOUND');
    expect((await lobby()).open).toEqual([]);
  });
});
