import {
  MATCH_PAGE_SIZE,
  pastMatchPageSchema,
  playerRecordSchema,
  roomSchema,
} from '@betaway/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('player records', () => {
  let app: TestApp;
  let ada: SignedInUser, tunde: SignedInUser, chidi: SignedInUser;
  let roomId: string;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    chidi = await createSignedInUser(app, 'chidi');
    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Table' })).body);
    roomId = room.id;
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
  });
  afterAll(() => app.close());

  /** Stored directly, because matches.test.ts covers play. The first player wins. */
  async function finished(...players: SignedInUser[]): Promise<string> {
    const { id } = await app.database.match.create({
      data: {
        roomId,
        openedById: players[0]!.id,
        winnerId: players[0]!.id,
        status: 'FINISHED',
        rounds: 3,
        players: {
          create: players.map((player, index) => ({
            userId: player.id,
            status: 'ACCEPTED' as const,
            score: 3 - index,
          })),
        },
      },
    });
    return id;
  }
  const recordOf = async (user: SignedInUser) =>
    playerRecordSchema.parse((await user.get('/records/me').expect(200)).body);
  const page = async (user: SignedInUser, path: string) =>
    pastMatchPageSchema.parse((await user.get(path).expect(200)).body);

  it('counts a match that was really played', async () => {
    const opened = await ada.post(`/rooms/${roomId}/matches`, {
      totalRounds: 3,
      playerIds: [tunde.id],
    });
    const { id } = (opened.body as { match: { id: string } }).match;
    await tunde.post(`/matches/${id}/responses`, { accept: true }).expect(200);
    await ada.post(`/matches/${id}/start`).expect(200);
    for (const turn of [1, 2, 3]) {
      expect(await recordOf(ada)).toMatchObject({ played: 0, won: 0, opponents: [] });
      await ada.post(`/matches/${id}/choices`, { turn, choice: 'ROCK' }).expect(200);
      await tunde.post(`/matches/${id}/choices`, { turn, choice: 'SCISSORS' }).expect(200);
    }

    expect(await recordOf(ada)).toMatchObject({
      played: 1,
      won: 1,
      opponents: [{ id: tunde.id, username: 'tunde', played: 1, won: 1, lost: 0 }],
    });
    expect(await recordOf(tunde)).toMatchObject({ played: 1, won: 0 });
    const { matches, next } = await page(tunde, '/records/me/matches');
    expect(next).toBeNull();
    expect(matches).toMatchObject([
      {
        id,
        winnerId: ada.id,
        players: [
          { id: ada.id, score: 3 },
          { id: tunde.id, score: 0 },
        ],
      },
    ]);
  });

  it('counts a head-to-head only by who won, even when a third player did', async () => {
    await finished(ada, tunde);
    await finished(tunde, ada, chidi);
    await finished(chidi, ada, tunde);

    const record = await recordOf(ada);
    expect(record).toMatchObject({ played: 3, won: 1 });
    expect(record.opponents).toMatchObject([
      { id: tunde.id, played: 3, won: 1, lost: 1 },
      { id: chidi.id, played: 2, won: 0, lost: 1 },
    ]);
  });

  it('leaves out cancelled matches and players who never accepted', async () => {
    const cancelled = await finished(ada, tunde);
    await app.database.match.update({
      where: { id: cancelled },
      data: { status: 'CANCELLED', winnerId: null },
    });
    const played = await finished(ada, tunde);
    await app.database.matchPlayer.create({ data: { matchId: played, userId: chidi.id } });

    expect(await recordOf(chidi)).toEqual({ played: 0, won: 0, opponents: [] });
    expect((await page(chidi, '/records/me/matches')).matches).toEqual([]);
    const { matches } = await page(ada, '/records/me/matches');
    expect(matches.map(({ id }) => id)).toEqual([played]);
    expect(matches[0]!.players.map(({ id }) => id)).toEqual([ada.id, tunde.id]);
    expect((await recordOf(ada)).opponents.map(({ id }) => id)).toEqual([tunde.id]);
  });

  it('keeps the loss when the winner deletes their account', async () => {
    const id = await finished(tunde, ada);
    // Deleting the opener would delete the match too. See Games in docs/engineering.md.
    await app.database.match.update({ where: { id }, data: { openedById: ada.id } });
    await app.database.user.delete({ where: { id: tunde.id } });

    expect(await recordOf(ada)).toEqual({ played: 1, won: 0, opponents: [] });
    expect((await page(ada, '/records/me/matches')).matches).toMatchObject([{ winnerId: null }]);
  });

  it('pages through matches without repeating or missing any', async () => {
    const ids: string[] = [];
    for (let index = 0; index < MATCH_PAGE_SIZE + 2; index++) ids.push(await finished(ada, tunde));
    const newestFirst = ids.toReversed();

    for (const path of ['/records/me/matches', `/rooms/${roomId}/matches`]) {
      const first = await page(ada, path);
      expect(first.matches).toHaveLength(MATCH_PAGE_SIZE);
      const last = await page(ada, `${path}?before=${first.next}`);
      expect(last.next).toBeNull();
      expect([...first.matches, ...last.matches].map(({ id }) => id)).toEqual(newestFirst);
    }
    await ada.get('/records/me/matches?before=nonsense').expect(400);
  });

  it("shows a room's matches only to its members", async () => {
    await finished(ada, tunde);
    expect((await page(tunde, `/rooms/${roomId}/matches`)).matches).toHaveLength(1);
    await chidi.get(`/rooms/${roomId}/matches`).expect(404);
    await app.http().get('/records/me').expect(401);
  });
});
