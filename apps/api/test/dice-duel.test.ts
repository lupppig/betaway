import {
  matchViewSchema,
  pastMatchPageSchema,
  roomSchema,
  type ErrorCode,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dice } from '../src/modules/matches/application/dice.js';
import { diceDuel as engine, type Roll } from '../src/modules/matches/domain/dice-duel.js';
import type { RoundsState } from '../src/modules/matches/domain/rounds.js';
import { roundsOf } from './support/rounds.js';
import { closeConnections, connect } from './support/connection.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

describe('dice duel rules', () => {
  type State = RoundsState<Roll>;
  /** Plays one round. Null does not roll in time. */
  function playRound(state: State, rolls: (Roll | null)[]): State {
    const { contenders, turn } = state;
    let next = state;
    contenders.forEach((id, index) => {
      const move = rolls[index];
      if (move)
        next = engine.act(next, { type: 'ROLLED', playerId: id, turn, dice: move }) as State;
    });
    return rolls.includes(null) ? engine.timeOut(next) : next;
  }
  const play = (players: string, ...rounds: (Roll | null)[][]) =>
    rounds.reduce(playRound, engine.start([...players], { totalRounds: 3 }));

  it('gives a point to the highest total, whichever dice make it', () => {
    expect(
      play('ABC', [
        [6, 1],
        [4, 4],
        [5, 2],
      ]).scores,
    ).toEqual({ A: 0, B: 1, C: 0 });
    expect(
      play('ABC', [
        [6, 2],
        [4, 4],
        [1, 1],
      ]).scores,
    ).toEqual({ A: 1, B: 1, C: 0 });
  });

  it('gives nothing to someone who does not roll in time', () => {
    const state = play('AB', [[1, 1], null]);
    expect(state.scores).toEqual({ A: 1, B: 0 });
    expect(state.lastRound?.moves[1]).toEqual({ playerId: 'B', move: null, points: 0 });
  });

  it('rolls again among the leaders until one is ahead', () => {
    const tie: Roll[] = [
      [3, 3],
      [5, 1],
      [1, 1],
    ];
    let state = play('ABC', tie, tie, tie);
    expect(state.contenders).toEqual(['A', 'B']);
    expect(state.outcome).toBeNull();
    state = playRound(state, [
      [2, 2],
      [1, 3],
    ]);
    expect(state.outcome).toBeNull();
    state = playRound(state, [
      [2, 2],
      [1, 4],
    ]);
    expect(state.outcome).toEqual({ type: 'WON', winnerId: 'B' });
  });

  it('abandons the match after two rounds without a roll', () => {
    expect(play('AB', [null, null], [null, null]).outcome).toEqual({ type: 'ABANDONED' });
  });

  it('rolls every face about equally often', () => {
    const faces = new Map<number, number>();
    const dice = new Dice();
    for (let i = 0; i < 6_000; i++) {
      for (const face of dice.roll()) faces.set(face, (faces.get(face) ?? 0) + 1);
    }
    expect([...faces.keys()].toSorted()).toEqual([1, 2, 3, 4, 5, 6]);
    // Each expects 2,000. A fair die strays this far less than once in a million runs.
    for (const count of faces.values()) expect(Math.abs(count - 2_000)).toBeLessThan(230);
  });
});

describe('dice duel matches', () => {
  let app: TestApp;
  let ada: SignedInUser, tunde: SignedInUser;
  let roomId: string;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await app.reset();
    ada = await createSignedInUser(app, 'ada');
    tunde = await createSignedInUser(app, 'tunde');
    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Table' })).body);
    await tunde.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    roomId = room.id;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    closeConnections();
  });
  afterAll(() => app.close());

  async function start(game: string, stake = 0): Promise<string> {
    const opened = await ada
      .post(`/rooms/${roomId}/matches`, { game, totalRounds: 3, playerIds: [tunde.id], stake })
      .expect(201);
    const { id } = matchViewSchema.parse(opened.body).match!;
    await tunde.post(`/matches/${id}/responses`, { accept: true }).expect(200);
    await ada.post(`/matches/${id}/start`).expect(200);
    return id;
  }
  const roll = (user: SignedInUser, id: string, turn: number, extra = {}) =>
    user.post(`/matches/${id}/rolls`, { turn, ...extra });
  const expectError = (response: Response, status: number, code: ErrorCode) => {
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  };

  it('plays a staked match, pays the winner and records the game', async () => {
    const rolls: Roll[] = [
      [6, 6],
      [1, 2],
      [5, 5],
      [2, 2],
      [1, 1],
      [6, 5],
    ];
    const spy = vi.spyOn(app.get(Dice), 'roll');
    for (const dice of rolls) spy.mockReturnValueOnce(dice);
    const id = await start('DICE_DUEL', 100_000);
    for (const turn of [1, 2, 3]) {
      // Dice sent by a player are ignored.
      await roll(ada, id, turn, { dice: [6, 6] }).expect(200);
      await roll(tunde, id, turn).expect(200);
    }
    const { match } = matchViewSchema.parse(
      (await tunde.get(`/rooms/${roomId}/matches/latest`)).body,
    );
    expect(match).toMatchObject({ game: 'DICE_DUEL', status: 'FINISHED', winnerId: ada.id });
    expect(roundsOf(match).lastRound!.moves).toContainEqual({
      playerId: ada.id,
      move: [1, 1],
      points: 0,
    });
    expect(match!.players.find((player) => player.id === ada.id)).toMatchObject({
      score: 2,
      prize: 200_000,
    });
    const past = pastMatchPageSchema.parse((await ada.get(`/rooms/${roomId}/matches`)).body);
    expect(past.matches[0]?.game).toBe('DICE_DUEL');
  });

  it('shows no dice until everyone has rolled, not even your own', async () => {
    const id = await start('DICE_DUEL');
    const watcher = await connect(app, tunde);
    expect(await watcher.follow(roomId)).toBe(true);
    const own = await roll(ada, id, 1).expect(200);
    const seen = await tunde.get(`/rooms/${roomId}/matches/latest`).expect(200);
    await vi.waitFor(() => expect(watcher.events).toHaveLength(1));
    for (const body of [own.body, seen.body]) {
      const view = matchViewSchema.parse(body);
      expect(view.yourChoice).toBeNull();
      expect(view.match?.play).toMatchObject({ movedIds: [ada.id], lastRound: null });
    }
    // Any dice would appear as a pair of numbers.
    expect(JSON.stringify([own.body, seen.body, watcher.events])).not.toMatch(/\[\d,\d\]/);
    expectError(await roll(ada, id, 1), 409, 'ALREADY_PLAYED');
  });

  it('rolls once when the same player rolls several times at once', async () => {
    const id = await start('DICE_DUEL');
    const responses = await Promise.all(Array.from({ length: 5 }, () => roll(ada, id, 1)));
    expect(responses.map(({ status }) => status).toSorted()).toEqual([200, 409, 409, 409, 409]);
  });

  it('refuses a move from the other game', async () => {
    const dice = await start('DICE_DUEL');
    expectError(
      await ada.post(`/matches/${dice}/choices`, { turn: 1, choice: 'ROCK' }),
      409,
      'WRONG_GAME',
    );
    await app.database.match.deleteMany();
    const rps = await start('ROCK_PAPER_SCISSORS');
    expectError(await roll(ada, rps, 1), 409, 'WRONG_GAME');
    await app.database.match.deleteMany();
    const unknown = { game: 'POKER', totalRounds: 3, playerIds: [tunde.id] };
    expectError(await ada.post(`/rooms/${roomId}/matches`, unknown), 400, 'VALIDATION_FAILED');
  });
});
