import {
  apiErrorSchema,
  matchViewSchema,
  roomSchema,
  type ErrorCode,
  type RoomResponse,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaServer } from '../src/modules/rooms/application/media-server.js';
import { RoomError } from '../src/modules/rooms/domain/room-error.js';
import { closeConnections, connect } from './support/connection.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('host controls', () => {
  let app: TestApp;
  let host: SignedInUser, tunde: SignedInUser, chidi: SignedInUser;
  let room: RoomResponse;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    vi.restoreAllMocks();
    await app.reset();
    host = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    chidi = await createSignedInUser(app, 'chidi');
    room = roomSchema.parse((await host.post('/rooms', { name: 'Table' })).body);
    await join(tunde).expect(200);
    await join(chidi).expect(200);
  });
  afterEach(closeConnections);
  afterAll(() => app.close());

  const join = (user: SignedInUser, token = room.invite!.token) =>
    user.post('/rooms/joins', { token });
  const remove = (user: SignedInUser, by = host) =>
    by.delete(`/rooms/${room.id}/members/${user.id}`);
  const close = () => host.delete(`/rooms/${room.id}`);
  const getRoom = async (user: SignedInUser) =>
    roomSchema.parse((await user.get(`/rooms/${room.id}`).expect(200)).body);
  const latest = async () =>
    matchViewSchema.parse((await host.get(`/rooms/${room.id}/matches/latest`)).body).match!;

  async function challenge(opener: SignedInUser, ...opponents: SignedInUser[]): Promise<string> {
    const response = await opener
      .post(`/rooms/${room.id}/matches`, {
        totalRounds: 3,
        playerIds: opponents.map(({ id }) => id),
      })
      .expect(201);
    return matchViewSchema.parse(response.body).match!.id;
  }
  const accept = (user: SignedInUser, matchId: string) =>
    user.post(`/matches/${matchId}/responses`, { accept: true });

  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  }

  it('removes someone, who cannot rejoin until the host lets them back in', async () => {
    const connection = await connect(app, tunde);
    await connection.follow(room.id);
    await remove(tunde).expect(204);

    expectError(await tunde.get(`/rooms/${room.id}`), 404, 'ROOM_NOT_FOUND');
    // Their screen is told once, and then hears nothing more from the room.
    await vi.waitFor(() => expect(connection.events).toEqual([{ type: 'room.updated' }]));
    await remove(chidi).expect(204);
    expect(connection.events).toHaveLength(1);

    const renewed = roomSchema.parse((await host.post(`/rooms/${room.id}/invites`)).body);
    expect(renewed.removed.map(({ username }) => username)).toEqual(['tunde', 'chidi']);
    expectError(await join(tunde, renewed.invite!.token), 403, 'REMOVED_FROM_ROOM');

    await host.delete(`/rooms/${room.id}/bans/${tunde.id}`).expect(204);
    await join(tunde, renewed.invite!.token).expect(200);
    expect((await getRoom(host)).removed.map(({ username }) => username)).toEqual(['chidi']);
    expect((await getRoom(tunde)).removed).toEqual([]);
  });

  it('is only for the host, and only for members', async () => {
    expectError(await remove(chidi, tunde), 403, 'HOST_ONLY');
    expectError(await tunde.delete(`/rooms/${room.id}/bans/${chidi.id}`), 403, 'HOST_ONLY');
    expectError(await remove(host), 409, 'HOST_CANNOT_LEAVE');
    const stranger = await createSignedInUser(app, 'eve');
    expectError(await remove(chidi, stranger), 404, 'ROOM_NOT_FOUND');
    expectError(await remove(stranger), 404, 'MEMBER_NOT_FOUND');
  });

  it('keeps players bound to a match, from acceptance until it ends', async () => {
    const id = await challenge(host, tunde, chidi);
    await accept(tunde, id).expect(200);
    expectError(await remove(tunde), 409, 'PLAYER_IN_MATCH');
    expectError(await close(), 409, 'MATCH_IN_PROGRESS');

    await host.post(`/matches/${id}/start`).expect(200);
    expectError(await remove(tunde), 409, 'PLAYER_IN_MATCH');
    expectError(await close(), 409, 'MATCH_IN_PROGRESS');
    // Nothing was half done: Tunde is still a member, and still plays.
    expect((await getRoom(host)).removed).toEqual([]);
    // Chidi never accepted, so nothing binds them.
    await remove(chidi).expect(204);

    for (const turn of [1, 2, 3]) {
      await host.post(`/matches/${id}/choices`, { turn, choice: 'SCISSORS' }).expect(200);
      await tunde.post(`/matches/${id}/choices`, { turn, choice: 'ROCK' }).expect(200);
    }
    expect(await latest()).toMatchObject({ status: 'FINISHED', winnerId: tunde.id });
    await remove(tunde).expect(204);
    await close().expect(204);
  });

  it('takes someone who has not accepted out of the challenge', async () => {
    const id = await challenge(host, tunde, chidi);
    await remove(chidi).expect(204);
    expect((await latest()).players.find((player) => player.id === chidi.id)?.status).toBe(
      'DECLINED',
    );
    expectError(await accept(chidi, id), 404, 'ROOM_NOT_FOUND');
    await remove(tunde).expect(204);
    expect((await latest()).status).toBe('CANCELLED');
  });

  it('cancels a challenge nobody accepted when its opener is removed or the room closes', async () => {
    await challenge(tunde, chidi);
    await remove(tunde).expect(204);
    expect((await latest()).status).toBe('CANCELLED');

    const id = await challenge(host, chidi);
    await close().expect(204);
    expect((await app.database.match.findUniqueOrThrow({ where: { id } })).status).toBe(
      'CANCELLED',
    );
  });

  it('never both removes someone and lets them accept at the same moment', async () => {
    for (let round = 0; round < 12; round++) {
      const id = await challenge(host, tunde, chidi);
      const [accepted, removed] = await Promise.all([accept(tunde, id), remove(tunde)]);
      expect([accepted.status, removed.status].toSorted()).toEqual(
        removed.status === 204 ? [204, 404] : [200, 409],
      );

      await host.delete(`/matches/${id}`).expect(200);
      if (removed.status === 204) {
        await host.delete(`/rooms/${room.id}/bans/${tunde.id}`).expect(204);
        await app.database.roomMember.create({
          data: { roomId: room.id, userId: tunde.id, role: 'PLAYER' },
        });
      }
    }
  });

  it('can retry removing someone after the media server fails', async () => {
    const media = app.get(MediaServer);
    const disconnect = vi
      .spyOn(media, 'disconnect')
      .mockRejectedValueOnce(new RoomError('MEDIA_UNAVAILABLE'));
    expectError(await remove(tunde), 503, 'MEDIA_UNAVAILABLE');
    await remove(tunde).expect(204);
    expect(disconnect).toHaveBeenCalledTimes(2);
  });
});
