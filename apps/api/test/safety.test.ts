import { randomUUID } from 'node:crypto';
import {
  apiErrorSchema,
  blockedPlayersSchema,
  joinedGameSchema,
  lobbySchema,
  messagePageSchema,
  roomSchema,
  type ErrorCode,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const CHESS = { game: 'CHESS', clockMinutes: 5, stake: 50_000 };

describe('blocking and reporting players', () => {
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

  const expectError = (response: Response, status: number, code: ErrorCode) => {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  };
  const blocked = async (user: SignedInUser) =>
    blockedPlayersSchema.parse((await user.get('/blocks').expect(200)).body);
  const post = async (user: SignedInUser) =>
    joinedGameSchema.parse((await user.post('/lobby/challenges', CHESS).expect(201)).body);

  it('lists blocked players by alias, and unblocks them', async () => {
    await ada.post('/blocks', { userId: tunde.id }).expect(204);
    // Blocking twice changes nothing.
    await ada.post('/blocks', { userId: tunde.id }).expect(204);
    expect(await blocked(ada)).toEqual([{ id: tunde.id, name: tunde.alias }]);
    expect(await blocked(tunde)).toEqual([]);

    await ada.delete(`/blocks/${tunde.id}`).expect(204);
    expect(await blocked(ada)).toEqual([]);
  });

  it('refuses to block yourself or someone who does not exist', async () => {
    expectError(await ada.post('/blocks', { userId: ada.id }), 400, 'CANNOT_BLOCK_SELF');
    expectError(await ada.post('/blocks', { userId: randomUUID() }), 404, 'PLAYER_NOT_FOUND');
    expectError(await ada.post('/blocks', { userId: 'tunde' }), 400, 'VALIDATION_FAILED');
    await app.http().post('/blocks').send({ userId: tunde.id }).expect(401);
  });

  it('never pairs two players when either blocked the other', async () => {
    const { roomId } = await post(ada);
    await tunde.post('/blocks', { userId: ada.id }).expect(204);

    // Tunde's terms match Ada's, but Tunde gets a challenge of their own, and so does Ada.
    expect((await post(tunde)).started).toBe(false);
    await ada.post('/blocks', { userId: chidi.id }).expect(204);
    expect((await post(chidi)).roomId).not.toBe(roomId);

    // Taking the challenge directly is refused too, both ways.
    const [mine] = await app.database.match.findMany({ where: { roomId }, select: { id: true } });
    expectError(await tunde.post(`/lobby/challenges/${mine!.id}/seats`), 403, 'PLAYER_BLOCKED');
    expectError(await chidi.post(`/lobby/challenges/${mine!.id}/seats`), 403, 'PLAYER_BLOCKED');

    // Someone else still gets it.
    const kemi = await createSignedInUser(app, 'kemi');
    expect(await post(kemi)).toEqual({ roomId, started: true });
  });

  it("leaves a blocked player's open challenges out of the lobby, both ways", async () => {
    await post(ada);
    await tunde.post('/blocks', { userId: ada.id }).expect(204);
    const openTo = async (user: SignedInUser) =>
      lobbySchema.parse((await user.get('/lobby').expect(200)).body).open.length;

    expect(await openTo(tunde)).toBe(0);
    // Ada did not block Tunde, but was blocked, so Tunde's challenges are left out for her too.
    await post(tunde);
    expect(await openTo(ada)).toBe(1);
    // Someone else, and a visitor, see both.
    expect(await openTo(chidi)).toBe(2);
    expect(lobbySchema.parse((await app.http().get('/lobby').expect(200)).body).open).toHaveLength(
      2,
    );
  });

  it("hides a blocked player's chat from the one who blocked them", async () => {
    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Table' })).body);
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    const say = (user: SignedInUser, body: string) =>
      user.post(`/rooms/${room.id}/messages`, { body, clientId: randomUUID() }).expect(201);
    const read = async (user: SignedInUser) =>
      messagePageSchema
        .parse((await user.get(`/rooms/${room.id}/messages`).expect(200)).body)
        .messages.map(({ body }) => body);
    await say(ada, 'Good luck');
    await say(tunde, 'Something rude');

    await ada.post('/blocks', { userId: tunde.id }).expect(204);
    expect(await read(ada)).toEqual(['Good luck']);
    expect(await read(tunde)).toEqual(['Good luck', 'Something rude']);
  });

  it('keeps a report for review', async () => {
    await ada
      .post('/reports', { userId: tunde.id, reason: 'ABUSE', note: '  Insults in chat  ' })
      .expect(204);
    await ada.post('/reports', { userId: tunde.id, reason: 'CHEATING', note: '' }).expect(204);
    expect(
      await app.database.report.findMany({
        orderBy: { createdAt: 'asc' },
        select: { reporterId: true, reportedId: true, reason: true, note: true, roomId: true },
      }),
    ).toEqual([
      {
        reporterId: ada.id,
        reportedId: tunde.id,
        reason: 'ABUSE',
        note: 'Insults in chat',
        roomId: null,
      },
      { reporterId: ada.id, reportedId: tunde.id, reason: 'CHEATING', note: null, roomId: null },
    ]);

    expectError(
      await ada.post('/reports', { userId: ada.id, reason: 'SPAM' }),
      400,
      'CANNOT_BLOCK_SELF',
    );
    expectError(
      await ada.post('/reports', { userId: randomUUID(), reason: 'SPAM' }),
      404,
      'PLAYER_NOT_FOUND',
    );
    expectError(
      await ada.post('/reports', { userId: tunde.id, reason: 'RUDE' }),
      400,
      'VALIDATION_FAILED',
    );
  });
});
