import { createHash } from 'node:crypto';
import {
  apiErrorSchema,
  mediaAccessSchema,
  ROOM_CAPACITY,
  roomInvitePreviewSchema,
  roomSchema,
  type ErrorCode,
  type RoomResponse,
} from '@betaway/contracts';
import { AccessToken, RoomServiceClient, TokenVerifier } from 'livekit-server-sdk';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaServer } from '../src/modules/rooms/application/media-server.js';
import { RoomError } from '../src/modules/rooms/domain/room-error.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const env = process.env as Record<string, string>;
const keys = () => [env.LIVEKIT_API_KEY!, env.LIVEKIT_API_SECRET!] as const;

describe('rooms', () => {
  let app: TestApp;
  let media: MediaServer;
  let livekit: RoomServiceClient;

  beforeAll(async () => {
    app = await startTestApp();
    media = app.get(MediaServer);
    livekit = new RoomServiceClient(env.LIVEKIT_URL!.replace(/^ws/, 'http'), ...keys());
  });
  beforeEach(async () => {
    vi.restoreAllMocks();
    await app.reset();
  });
  afterAll(() => app.close());

  const signedInUser = (username: string) => createSignedInUser(app, username);

  async function createRoom(host: SignedInUser): Promise<RoomResponse> {
    const response = await host.post('/rooms', { name: ' Friday chess ' }).expect(201);
    return roomSchema.parse(response.body);
  }
  const join = (user: SignedInUser, room: RoomResponse) =>
    user.post('/rooms/joins', { token: room.invite!.token });

  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  }

  async function sendWebhook(event: object, secret = env.LIVEKIT_API_SECRET!) {
    const body = JSON.stringify(event);
    const token = new AccessToken(env.LIVEKIT_API_KEY, secret);
    token.sha256 = createHash('sha256').update(body).digest('base64');
    return app
      .http()
      .post('/livekit/webhooks')
      .set('Content-Type', 'application/webhook+json')
      .set('Authorization', await token.toJwt())
      .send(body);
  }
  const callEvent = (event: string, room: RoomResponse, user: SignedInUser, sid: string) => ({
    event,
    room: { name: room.id },
    participant: { identity: user.id, sid },
  });
  async function connectedIds(viewer: SignedInUser, room: RoomResponse) {
    const response = await viewer.get(`/rooms/${room.id}`).expect(200);
    return roomSchema
      .parse(response.body)
      .members.filter(({ connected }) => connected)
      .map(({ id }) => id);
  }

  it('refuses every room endpoint without a session', async () => {
    for (const request of [
      app.http().post('/rooms').send({ name: 'x' }),
      app.http().get('/rooms'),
      app.http().post('/rooms/joins').send({ token: 'x' }),
      app.http().post('/rooms/invite-previews').send({ token: 'x' }),
    ]) {
      expectError(await request, 401, 'UNAUTHENTICATED');
    }
  });

  it('lets an invited user preview and join, and shows the invite only to the host', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    expect(room.name).toBe('Friday chess');
    expect(room.members).toMatchObject([{ id: host.id, role: 'HOST', connected: false }]);

    const preview = await friend
      .post('/rooms/invite-previews', { token: room.invite!.token })
      .expect(200);
    expect(roomInvitePreviewSchema.parse(preview.body)).toEqual({
      roomName: 'Friday chess',
      hostName: host.alias,
      memberCount: 1,
    });

    const joined = roomSchema.parse((await join(friend, room).expect(200)).body);
    expect(joined.invite).toBeNull();
    expect(joined.members.map(({ id, role }) => [id, role])).toEqual([
      [host.id, 'HOST'],
      [friend.id, 'PLAYER'],
    ]);
    expect(JSON.stringify(joined)).not.toContain('@example.com');
    // Strangers see aliases, never usernames.
    expect(JSON.stringify(joined)).not.toMatch(/"(ada|tunde)"/);

    // Joining again changes nothing.
    expect(roomSchema.parse((await join(friend, room).expect(200)).body).members).toHaveLength(2);
    expect((await friend.get('/rooms').expect(200)).body).toHaveLength(1);
  });

  it('hides a room from people who are not members', async () => {
    const [host, stranger] = [await signedInUser('ada'), await signedInUser('eve')];
    const { id } = await createRoom(host);
    for (const request of [
      stranger.get(`/rooms/${id}`),
      stranger.post(`/rooms/${id}/media-tokens`),
      stranger.post(`/rooms/${id}/invites`),
      stranger.delete(`/rooms/${id}/members/me`),
      stranger.delete(`/rooms/${id}`),
      host.get('/rooms/not-a-uuid'),
    ]) {
      expectError(await request, 404, 'ROOM_NOT_FOUND');
    }
    expect((await stranger.get('/rooms').expect(200)).body).toEqual([]);
  });

  it('refuses expired, replaced and unknown invites', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    const renewed = roomSchema.parse((await host.post(`/rooms/${room.id}/invites`)).body);

    expectError(await join(friend, room), 404, 'INVITE_INVALID');
    expectError(await friend.post('/rooms/joins', { token: 'guess' }), 404, 'INVITE_INVALID');

    await app.database.room.update({
      where: { id: room.id },
      data: { inviteExpiresAt: new Date(Date.now() - 1_000) },
    });
    expectError(await join(friend, renewed), 404, 'INVITE_INVALID');
    const preview = friend.post('/rooms/invite-previews', { token: renewed.invite!.token });
    expectError(await preview, 404, 'INVITE_INVALID');
  });

  it('never exceeds its capacity when people join at the same moment', async () => {
    const room = await createRoom(await signedInUser('ada'));
    const friends = await Promise.all(
      Array.from({ length: ROOM_CAPACITY + 3 }, (_, index) => signedInUser(`friend_${index}`)),
    );
    const responses = await Promise.all(friends.map((friend) => join(friend, room)));

    const refused = responses.filter(({ status }) => status !== 200);
    expect(refused).toHaveLength(4);
    for (const response of refused) expectError(response, 409, 'ROOM_FULL');
    expect(await app.database.roomMember.count()).toBe(ROOM_CAPACITY);
  });

  it('lets only the host replace the invite or close the room, and never leave it', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    await join(friend, room).expect(200);

    expectError(await friend.post(`/rooms/${room.id}/invites`), 403, 'HOST_ONLY');
    expectError(await friend.delete(`/rooms/${room.id}`), 403, 'HOST_ONLY');
    expectError(await host.delete(`/rooms/${room.id}/members/me`), 409, 'HOST_CANNOT_LEAVE');

    await friend.delete(`/rooms/${room.id}/members/me`).expect(204);
    expectError(await friend.get(`/rooms/${room.id}`), 404, 'ROOM_NOT_FOUND');
  });

  it('gives a member a short-lived token for this room only', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    const response = await host.post(`/rooms/${room.id}/media-tokens`).expect(201);
    const access = mediaAccessSchema.parse(response.body);

    const claims = await new TokenVerifier(...keys()).verify(access.token);
    expect(claims.sub).toBe(host.id);
    // The call shows the alias, like everything else.
    expect(claims.name).toBe(host.alias);
    expect(claims.exp! - Date.now() / 1_000).toBeLessThanOrEqual(120);
    expect(claims.video).toEqual({
      room: room.id,
      roomJoin: true,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: ['camera', 'microphone'],
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });
    const [created] = await livekit.listRooms([room.id]);
    expect(created?.maxParticipants).toBe(ROOM_CAPACITY);
  });

  it('shows a member by their alias, unless they show their name in this room', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    await join(friend, room).expect(200);
    const named = async (viewer: SignedInUser) =>
      Object.fromEntries(
        roomSchema
          .parse((await viewer.get(`/rooms/${room.id}`)).body)
          .members.map(({ id, name, nameShown }) => [id, [name, nameShown]]),
      );
    expect(await named(friend)).toEqual({
      [host.id]: [host.alias, false],
      [friend.id]: [friend.alias, false],
    });

    const shown = await host.patch(`/rooms/${room.id}/members/me`, { showName: true }).expect(200);
    expect(roomSchema.parse(shown.body).members[0]).toMatchObject({ name: 'ada', nameShown: true });
    expect((await named(friend))[host.id]).toEqual(['ada', true]);
    const token = mediaAccessSchema.parse(
      (await host.post(`/rooms/${room.id}/media-tokens`).expect(201)).body,
    ).token;
    expect((await new TokenVerifier(...keys()).verify(token)).name).toBe('ada');
    // Only in this room: another room still sees the alias.
    const other = await createRoom(host);
    expect(other.members[0]!.name).toBe(host.alias);

    // A call in progress shows the change at once.
    const rename = vi.spyOn(media, 'rename');
    await host.patch(`/rooms/${room.id}/members/me`, { showName: false }).expect(200);
    expect((await named(friend))[host.id]).toEqual([host.alias, false]);
    expect(rename).toHaveBeenCalledWith(room.id, host.id, host.alias);
    await host.patch(`/rooms/${room.id}/members/me`, { showName: 'yes' }).expect(400);
  });

  it('takes someone out of the call if their name cannot be hidden there', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    await host.patch(`/rooms/${room.id}/members/me`, { showName: true }).expect(200);
    vi.spyOn(media, 'rename').mockRejectedValue(new Error('LiveKit is down'));
    const disconnect = vi.spyOn(media, 'disconnect');

    await host.patch(`/rooms/${room.id}/members/me`, { showName: false }).expect(200);
    expect(disconnect).toHaveBeenCalledWith(room.id, host.id);
  });

  it('ends the call when the host closes the room', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    await host.post(`/rooms/${room.id}/media-tokens`).expect(201);
    await host.delete(`/rooms/${room.id}`).expect(204);

    expect(await livekit.listRooms([room.id])).toEqual([]);
    expectError(await host.post(`/rooms/${room.id}/media-tokens`), 404, 'ROOM_NOT_FOUND');
    expectError(await join(host, room), 404, 'INVITE_INVALID');
    expect((await host.get('/rooms').expect(200)).body).toEqual([]);
  });

  it('issues no token when the room closes while the call is being opened', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    const openRoom = media.openRoom.bind(media);
    vi.spyOn(media, 'openRoom').mockImplementation(async (...args) => {
      await host.delete(`/rooms/${room.id}`).expect(204);
      await openRoom(...args);
    });

    expectError(await host.post(`/rooms/${room.id}/media-tokens`), 404, 'ROOM_NOT_FOUND');
    expect(await livekit.listRooms([room.id])).toEqual([]);
  });

  it('can retry closing after the media server fails', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    vi.spyOn(media, 'closeRoom').mockRejectedValueOnce(new RoomError('MEDIA_UNAVAILABLE'));

    expectError(await host.delete(`/rooms/${room.id}`), 503, 'MEDIA_UNAVAILABLE');
    await host.delete(`/rooms/${room.id}`).expect(204);
  });

  it('tracks who is in the call from signed webhooks', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    await join(friend, room).expect(200);

    const joined = callEvent('participant_joined', room, host, 'PA_1');
    expect((await sendWebhook(joined)).status).toBe(204);
    expect((await sendWebhook(joined)).status).toBe(204);
    await sendWebhook(callEvent('participant_joined', room, friend, 'PA_2'));
    expect(await connectedIds(host, room)).toEqual([host.id, friend.id]);

    // The host reconnects before LiveKit reports that the first connection ended.
    await sendWebhook(callEvent('participant_joined', room, host, 'PA_3'));
    await sendWebhook(callEvent('participant_left', room, host, 'PA_1'));
    expect(await connectedIds(host, room)).toEqual([host.id, friend.id]);

    await sendWebhook(callEvent('participant_left', room, friend, 'PA_2'));
    expect(await connectedIds(host, room)).toEqual([host.id]);
    await sendWebhook({ event: 'room_finished', room: { name: room.id } });
    expect(await connectedIds(host, room)).toEqual([]);
  });

  it('rejects webhooks that LiveKit did not sign', async () => {
    const host = await signedInUser('ada');
    const room = await createRoom(host);
    const event = callEvent('participant_joined', room, host, 'PA_1');

    expect((await sendWebhook(event, 'another secret with 32 characters')).status).toBe(401);
    await app.http().post('/livekit/webhooks').send(event).expect(401);
    expect(await connectedIds(host, room)).toEqual([]);
  });

  it('disconnects someone who enters a call after leaving the room', async () => {
    const [host, friend] = [await signedInUser('ada'), await signedInUser('tunde')];
    const room = await createRoom(host);
    const disconnect = vi.spyOn(media, 'disconnect');

    const entered = callEvent('participant_joined', room, friend, 'PA_1');
    expect((await sendWebhook(entered)).status).toBe(204);
    expect(disconnect).toHaveBeenCalledWith(room.id, friend.id);
  });
});
