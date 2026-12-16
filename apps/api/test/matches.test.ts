import {
  apiErrorSchema,
  FOLLOW_ROOM,
  matchViewSchema,
  ROOM_EVENT,
  roomEventSchema,
  roomSchema,
  type Choice,
  type ErrorCode,
  type MatchResponse,
  type RoomEvent,
} from '@betaway/contracts';
import { io, type Socket } from 'socket.io-client';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { replay, type MatchEvent } from '../src/modules/matches/domain/match.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('matches', () => {
  let app: TestApp;
  /** A second API instance on the same database and Redis. */
  let other: TestApp;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    app = await startTestApp();
    other = await startTestApp();
  });
  beforeEach(() => app.reset());
  afterEach(() => sockets.splice(0).forEach((socket) => socket.close()));
  afterAll(async () => {
    await app.close();
    await other.close();
  });

  /** A room whose first member is the host, and who opens the matches. */
  async function roomOf(...names: string[]) {
    const users = await Promise.all(names.map((name) => createSignedInUser(app, name)));
    const [host, ...friends] = users as [SignedInUser, ...SignedInUser[]];
    const room = roomSchema.parse((await host.post('/rooms', { name: 'Table' })).body);
    for (const friend of friends) {
      await friend.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    }
    return { room, users, host, friends };
  }
  const openMatch = (host: SignedInUser, roomId: string, opponents: SignedInUser[], rounds = 3) =>
    host.post(`/rooms/${roomId}/matches`, {
      totalRounds: rounds,
      playerIds: opponents.map(({ id }) => id),
    });

  async function startedMatch(...names: string[]) {
    const context = await roomOf(...names);
    const { host, friends, room } = context;
    const { id } = matchOf(await openMatch(host, room.id, friends).expect(201));
    for (const friend of friends) {
      await friend.post(`/matches/${id}/responses`, { accept: true }).expect(200);
    }
    const match = matchOf(await host.post(`/matches/${id}/start`).expect(200));
    return { ...context, id, match };
  }
  const choose = (user: SignedInUser, matchId: string, turn: number, choice: Choice) =>
    user.post(`/matches/${matchId}/choices`, { turn, choice });

  const viewOf = (response: Response) => matchViewSchema.parse(response.body);
  function matchOf(response: Response): MatchResponse {
    const { match } = viewOf(response);
    if (!match) throw new Error('There is no match');
    return match;
  }
  const latest = async (user: SignedInUser, roomId: string) =>
    viewOf(await user.get(`/rooms/${roomId}/matches/latest`).expect(200));

  function expectError(response: Response, status: number, code: ErrorCode) {
    expect(response.status).toBe(status);
    expect(apiErrorSchema.parse(response.body).code).toBe(code);
  }
  /** Makes the current stage overdue, so the clock ends it. */
  const runOutOfTime = (id: string) =>
    app.database.match.update({ where: { id }, data: { dueAt: new Date(Date.now() - 1) } });

  async function connect(
    user: SignedInUser | null,
    { server = app, origin = process.env.WEB_ORIGIN! } = {},
  ) {
    const url = new URL(await server.url());
    const socket = io(`http://127.0.0.1:${url.port}`, {
      path: '/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      extraHeaders: { origin, ...(user && { cookie: user.cookie }) },
    });
    sockets.push(socket);
    const events: RoomEvent[] = [];
    socket.on(ROOM_EVENT, (event: unknown) => events.push(roomEventSchema.parse(event)));
    const connected = await new Promise<boolean>((resolve) => {
      socket.once('connect', () => resolve(true));
      socket.once('connect_error', () => resolve(false));
    });
    const follow = async (roomId: string) =>
      ((await socket.timeout(2_000).emitWithAck(FOLLOW_ROOM, { roomId })) as { ok: boolean }).ok;
    return { connected, events, follow };
  }

  it('plays a match between three players and saves a result that can be replayed', async () => {
    const { users, host, room, id, match } = await startedMatch('ada', 'tunde', 'chidi');
    const [ada, tunde, chidi] = users as [SignedInUser, SignedInUser, SignedInUser];
    expect(match).toMatchObject({ status: 'PLAYING', play: { turn: 1, round: 1 } });
    expect(match.remainingMs).toBeGreaterThan(18_000);

    for (const turn of [1, 2, 3]) {
      await choose(ada, id, turn, 'ROCK').expect(200);
      await choose(tunde, id, turn, 'SCISSORS').expect(200);
      await choose(chidi, id, turn, 'SCISSORS').expect(200);
    }

    const final = (await latest(tunde, room.id)).match!;
    expect(final).toMatchObject({ status: 'FINISHED', winnerId: ada.id, remainingMs: null });
    expect(final.players.find((player) => player.id === ada.id)?.score).toBe(6);

    const events = await app.database.matchEvent.findMany({ orderBy: { sequence: 'asc' } });
    expect(events).toHaveLength(10);
    const replayed = replay(events.map(({ payload }) => payload as unknown as MatchEvent));
    expect(replayed?.outcome).toEqual({ type: 'WON', winnerId: ada.id });

    // The room is free for another match.
    await openMatch(host, room.id, [tunde]).expect(201);
  });

  it('keeps choices secret until the round ends', async () => {
    const { host, friends, room, id } = await startedMatch('ada', 'tunde', 'chidi');
    const [tunde, chidi] = friends as [SignedInUser, SignedInUser];
    const spy = await connect(tunde);
    expect(await spy.follow(room.id)).toBe(true);

    const own = viewOf(await choose(host, id, 1, 'PAPER').expect(200));
    expect(own.yourChoice).toBe('PAPER');
    expect((await latest(host, room.id)).yourChoice).toBe('PAPER');

    const seen = await tunde.get(`/rooms/${room.id}/matches/latest`).expect(200);
    expect(viewOf(seen).match?.play?.chosenIds).toEqual([host.id]);
    expect(viewOf(seen).yourChoice).toBeNull();
    await vi.waitFor(() => expect(spy.events).toHaveLength(1));
    expect(JSON.stringify([seen.body, spy.events])).not.toContain('PAPER');

    await choose(tunde, id, 1, 'ROCK');
    await choose(chidi, id, 1, 'ROCK');
    const { match } = await latest(tunde, room.id);
    expect(match?.play?.lastRound?.choices).toContainEqual({
      playerId: host.id,
      choice: 'PAPER',
      points: 2,
    });
  });

  it('counts every choice once when all players choose at the same moment', async () => {
    const { users, room, id } = await startedMatch('ada', 'tunde', 'chidi', 'zainab');
    const requests = users.flatMap((user) => [
      choose(user, id, 1, 'ROCK'),
      choose(user, id, 1, 'PAPER'),
    ]);
    const responses = await Promise.all(requests);

    expect(responses.filter(({ status }) => status === 200)).toHaveLength(4);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(4);
    const { match } = await latest(users[0]!, room.id);
    expect(match?.play).toMatchObject({ turn: 2, round: 2 });
    expect(match?.play?.lastRound?.choices).toHaveLength(4);
  });

  it('refuses choices that are repeated, late, or from someone who is not playing', async () => {
    const { host, friends, room, id } = await startedMatch('ada', 'tunde');
    const watcher = await createSignedInUser(app, 'zainab');
    expectError(await choose(watcher, id, 1, 'ROCK'), 404, 'ROOM_NOT_FOUND');
    await watcher.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    expectError(await choose(watcher, id, 1, 'ROCK'), 403, 'NOT_YOUR_TURN');

    await choose(host, id, 1, 'ROCK').expect(200);
    expectError(await choose(host, id, 1, 'PAPER'), 409, 'ALREADY_CHOSEN');
    await choose(friends[0]!, id, 1, 'SCISSORS').expect(200);
    expectError(await choose(host, id, 1, 'ROCK'), 409, 'MATCH_CHANGED');
  });

  it('ends a round when time runs out, and the match after two empty rounds', async () => {
    const { host, friends, room, id } = await startedMatch('ada', 'tunde');
    await choose(host, id, 1, 'ROCK').expect(200);
    await runOutOfTime(id);
    await vi.waitFor(async () => {
      const { match } = await latest(host, room.id);
      expect(match?.play).toMatchObject({ turn: 2, round: 2 });
    }, 4_000);
    const { match } = await latest(friends[0]!, room.id);
    expect(match?.players.find((player) => player.id === host.id)?.score).toBe(1);

    for (const turn of [2, 3]) {
      await runOutOfTime(id);
      await vi.waitFor(async () => {
        const current = (await latest(host, room.id)).match;
        expect(current?.play?.turn).toBe(turn + 1);
      }, 4_000);
    }
    expect((await latest(host, room.id)).match?.status).toBe('CANCELLED');
    // Two instances were running the clock. Each round still ended exactly once.
    const timeouts = await app.database.matchEvent.count({
      where: { payload: { path: ['type'], equals: 'TIMED_OUT' } },
    });
    expect(timeouts).toBe(3);
  });

  it('allows one open match per room, even when two are opened at once', async () => {
    const { host, friends, room } = await roomOf('ada', 'tunde');
    const responses = await Promise.all([
      openMatch(host, room.id, friends),
      openMatch(friends[0]!, room.id, [host]),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await app.database.match.count()).toBe(1);
  });

  it('handles invitations', async () => {
    const { host, friends, room } = await roomOf('ada', 'tunde', 'chidi');
    const [tunde, chidi] = friends as [SignedInUser, SignedInUser];
    const stranger = await createSignedInUser(app, 'eve');
    expectError(await openMatch(host, room.id, [stranger]), 409, 'OPPONENT_NOT_IN_ROOM');
    expectError(await openMatch(host, room.id, [host]), 409, 'OPPONENT_NOT_IN_ROOM');
    expectError(await openMatch(stranger, room.id, [host]), 404, 'ROOM_NOT_FOUND');

    const { id } = matchOf(await openMatch(host, room.id, friends).expect(201));
    expectError(await host.post(`/matches/${id}/start`), 409, 'NOT_ENOUGH_PLAYERS');
    await tunde.post(`/matches/${id}/responses`, { accept: true }).expect(200);
    expectError(await tunde.post(`/matches/${id}/start`), 403, 'OPENER_ONLY');
    expectError(await tunde.delete(`/matches/${id}`), 403, 'OPENER_ONLY');

    // Chidi has not answered, so the match starts without them.
    const match = matchOf(await host.post(`/matches/${id}/start`).expect(200));
    expect(match.play?.contenderIds.toSorted()).toEqual([host.id, tunde.id].toSorted());
    expectError(
      await chidi.post(`/matches/${id}/responses`, { accept: true }),
      409,
      'MATCH_CHANGED',
    );
    expectError(await host.delete(`/matches/${id}`), 409, 'MATCH_CHANGED');
  });

  it('cancels a match that everyone declined, or that nobody started in time', async () => {
    const { host, friends, room } = await roomOf('ada', 'tunde');
    const first = matchOf(await openMatch(host, room.id, friends));
    const declined = await friends[0]!.post(`/matches/${first.id}/responses`, { accept: false });
    expect(matchOf(declined).status).toBe('CANCELLED');

    const second = matchOf(await openMatch(host, room.id, friends).expect(201));
    await runOutOfTime(second.id);
    await vi.waitFor(async () => {
      expect((await latest(host, room.id)).match?.status).toBe('CANCELLED');
    }, 4_000);
  });

  it('pushes updates to members connected to another API instance', async () => {
    const { host, friends, room } = await roomOf('ada', 'tunde');
    const tunde = await connect(friends[0]!, { server: other });
    expect(await tunde.follow(room.id)).toBe(true);

    const opened = matchOf(await openMatch(host, room.id, friends).expect(201));
    await vi.waitFor(() =>
      expect(tunde.events).toContainEqual(
        expect.objectContaining({
          type: 'match.updated',
          match: expect.objectContaining({ id: opened.id, version: 1 }) as unknown,
        }),
      ),
    );
  });

  it('accepts live connections only from signed-in users on our own site', async () => {
    const { host, room } = await roomOf('ada');
    const eve = await createSignedInUser(app, 'eve');
    expect((await connect(null)).connected).toBe(false);
    expect((await connect(host, { origin: 'https://evil.example' })).connected).toBe(false);
    expect(await (await connect(eve)).follow(room.id)).toBe(false);
    expect(await (await connect(host)).follow(room.id)).toBe(true);
  });

  it('stops sending events to someone who leaves the room', async () => {
    const { host, friends, room } = await roomOf('ada', 'tunde', 'chidi');
    const [tunde, chidi] = friends as [SignedInUser, SignedInUser];
    const left = await connect(tunde);
    const stayed = await connect(chidi);
    await left.follow(room.id);
    await stayed.follow(room.id);

    await tunde.delete(`/rooms/${room.id}/members/me`).expect(204);
    await vi.waitFor(() => expect(stayed.events).toHaveLength(1));
    left.events.length = 0;
    await openMatch(host, room.id, [chidi]).expect(201);
    await vi.waitFor(() => expect(stayed.events).toHaveLength(2));
    expect(left.events).toEqual([]);
  });
});
