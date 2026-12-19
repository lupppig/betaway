import { randomUUID } from 'node:crypto';
import {
  apiErrorSchema,
  MESSAGE_PAGE_SIZE,
  messagePageSchema,
  messageSchema,
  roomSchema,
} from '@betaway/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeConnections, connect } from './support/connection.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('room chat', () => {
  let app: TestApp;
  /** A second API instance on the same database and Redis. */
  let other: TestApp;
  let host: SignedInUser, tunde: SignedInUser, stranger: SignedInUser;
  let roomId: string;

  beforeAll(async () => {
    app = await startTestApp();
    other = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    host = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    stranger = await createSignedInUser(app, 'chidi');
    const room = roomSchema.parse((await host.post('/rooms', { name: 'Table' })).body);
    roomId = room.id;
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
  });
  afterEach(closeConnections);
  afterAll(async () => {
    await app.close();
    await other.close();
  });

  const post = (user: SignedInUser, body: string, clientId: string = randomUUID()) =>
    user.post(`/rooms/${roomId}/messages`, { clientId, body });
  const posted = async (user: SignedInUser, body: string) =>
    messageSchema.parse((await post(user, body).expect(201)).body);
  const list = async (user: SignedInUser, query = '') =>
    messagePageSchema.parse((await user.get(`/rooms/${roomId}/messages${query}`).expect(200)).body);

  it('saves messages in order and pushes them to members on every API instance', async () => {
    const listener = await connect(other, tunde);
    expect(await listener.follow(roomId)).toBe(true);

    const first = await posted(host, '  Rock beats you.  ');
    const second = await posted(tunde, 'We will see');
    expect(first).toMatchObject({
      body: 'Rock beats you.',
      author: { id: host.id, name: host.alias },
    });
    expect(await list(tunde)).toEqual({ messages: [first, second], next: null });
    await vi.waitFor(() =>
      expect(listener.events).toEqual([
        { type: 'message.posted', message: first },
        { type: 'message.posted', message: second },
      ]),
    );
  });

  it('posts a message once however often it is sent', async () => {
    const clientId = randomUUID();
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => post(host, 'Ready?', clientId)),
    );
    expect(responses.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(responses.map(({ body }) => messageSchema.parse(body).id)).size).toBe(1);
    expect((await list(host)).messages).toHaveLength(1);

    // The same ID in another room is not a resend.
    const other = roomSchema.parse((await host.post('/rooms', { name: 'Other' })).body);
    const reused = await host.post(`/rooms/${other.id}/messages`, { clientId, body: 'Ready?' });
    expect(reused.status).toBe(409);
    expect(apiErrorSchema.parse(reused.body).code).toBe('MESSAGE_ID_USED');
  });

  it('lets authors delete their own messages and the host delete any', async () => {
    const listener = await connect(app, tunde);
    await listener.follow(roomId);
    const fromHost = await posted(host, 'Host');
    const own = await posted(tunde, 'Mine');
    const rude = await posted(tunde, 'Rude');
    const path = (id: string) => `/rooms/${roomId}/messages/${id}`;

    const refused = await tunde.delete(path(fromHost.id)).expect(403);
    expect(apiErrorSchema.parse(refused.body).code).toBe('NOT_YOUR_MESSAGE');
    await tunde.delete(path(own.id)).expect(204);
    await host.delete(path(rude.id)).expect(204);
    await host.delete(path(rude.id)).expect(204);

    expect((await list(tunde)).messages).toEqual([fromHost]);
    await vi.waitFor(() =>
      expect(listener.events).toContainEqual({ type: 'message.deleted', messageId: rude.id }),
    );
  });

  it('refuses anyone who is not a member', async () => {
    const message = await posted(host, 'Private');
    await stranger.get(`/rooms/${roomId}/messages`).expect(404);
    await post(stranger, 'Let me in').expect(404);
    await stranger.delete(`/rooms/${roomId}/messages/${message.id}`).expect(404);
    await app.http().get(`/rooms/${roomId}/messages`).expect(401);

    // Hosting another room gives no power over this one's messages.
    const own = roomSchema.parse((await stranger.post('/rooms', { name: 'Mine' })).body);
    await stranger.delete(`/rooms/${own.id}/messages/${message.id}`).expect(204);
    expect((await list(host)).messages).toHaveLength(1);

    await tunde.delete(`/rooms/${roomId}/members/me`).expect(204);
    await post(tunde, 'Still here').expect(404);
  });

  it('pages back through older messages', async () => {
    const rows = [];
    for (let index = 0; index < MESSAGE_PAGE_SIZE + 2; index++) {
      const data = { roomId, authorId: host.id, clientId: randomUUID(), body: `${index}` };
      rows.push(await app.database.message.create({ data }));
    }
    const newest = await list(tunde);
    expect(newest.messages).toHaveLength(MESSAGE_PAGE_SIZE);
    const older = await list(tunde, `?before=${newest.next}`);
    expect(older.next).toBeNull();
    expect([...older.messages, ...newest.messages].map(({ id }) => id)).toEqual(
      rows.map(({ id }) => id),
    );
  });

  it('rejects empty and long messages, and flooding', async () => {
    await post(host, '   ').expect(400);
    await post(host, 'a'.repeat(501)).expect(400);
    const responses = await Promise.all(Array.from({ length: 11 }, () => post(tunde, 'spam')));
    const refused = responses.filter(({ status }) => status === 429);
    expect(refused).toHaveLength(1);
    expect(apiErrorSchema.parse(refused[0]!.body).message).toMatch(/Try again in \d+ seconds?\./);
  });
});
