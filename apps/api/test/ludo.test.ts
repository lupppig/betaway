import {
  ludoSquare,
  matchViewSchema,
  roomSchema,
  walletSchema,
  type LudoPlayResponse,
} from '@betaway/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dice } from '../src/modules/matches/application/dice.js';
import { ludo, movableTokens, type LudoState } from '../src/modules/matches/domain/ludo.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

/** A game in which each player's tokens have taken these steps. A is to roll. */
function table(...tokens: number[][]): LudoState {
  const ids = ['A', 'B', 'C', 'D'].slice(0, tokens.length);
  const state = ludo.start(ids, {});
  return {
    ...state,
    players: state.players.map((player, index) => ({ ...player, tokens: tokens[index]! })),
  };
}
const YARD = [0, 0, 0, 0];
const roll = (state: LudoState, die: number) =>
  ludo.act(state, {
    type: 'DIE_ROLLED',
    playerId: state.activeId,
    turn: state.turn,
    die,
  }) as LudoState;
const move = (state: LudoState, token: number) =>
  ludo.act(state, {
    type: 'TOKEN_MOVED',
    playerId: state.activeId,
    turn: state.turn,
    token,
  }) as LudoState;
const tokensOf = (state: LudoState, id: string) =>
  state.players.find(({ playerId }) => playerId === id)!.tokens;

describe('ludo rules', () => {
  it('needs a six to leave the yard, and gives another roll for it', () => {
    const passed = roll(table(YARD, YARD), 5);
    expect(passed).toMatchObject({ activeId: 'B', die: null, last: { die: 5, token: null } });
    const out = roll(table(YARD, YARD), 6);
    expect(tokensOf(out, 'A')).toEqual([1, 0, 0, 0]);
    expect(out).toMatchObject({ activeId: 'A', die: null, last: { die: 6, token: 0 } });
  });

  it('lets the player choose when tokens differ', () => {
    const rolled = roll(table([3, 10, 0, 57], YARD), 4);
    expect(movableTokens(rolled)).toEqual([0, 1]);
    expect(
      ludo.act(rolled, { type: 'DIE_ROLLED', playerId: 'A', turn: rolled.turn, die: 6 }),
    ).toEqual({ refused: 'ALREADY_PLAYED' });
    expect(move(rolled, 2)).toEqual({ refused: 'ILLEGAL_MOVE' });
    const moved = move(rolled, 1);
    expect(tokensOf(moved, 'A')).toEqual([3, 14, 0, 57]);
    expect(moved).toMatchObject({ activeId: 'B', scores: { A: 74, B: 0 } });
  });

  it('ends the turn at the third six in a row', () => {
    const state = roll(roll(table([1, 1, 1, 1], YARD), 6), 6);
    expect(movableTokens(state)).not.toHaveLength(0);
    const third = roll(move(state, 0), 6);
    expect(third).toMatchObject({ activeId: 'B', sixes: 0, last: { thirdSix: true, token: null } });
  });

  it('sends captured tokens to the yard and gives another roll, but not on a safe square', () => {
    // With two players, B enters 26 squares after A.
    const [target, safe] = [31, 35];
    expect(ludoSquare(0, target)).toBe(ludoSquare(2, 5));
    expect(ludoSquare(0, safe)).toBe(ludoSquare(2, 9));
    const captured = roll(table([target - 2, 57, 57, 57], [5, 5, 9, 0]), 2);
    expect(tokensOf(captured, 'B')).toEqual([0, 0, 9, 0]);
    expect(captured).toMatchObject({ activeId: 'A', last: { capturedIds: ['B'] } });
    const shared = roll(table([safe - 2, 57, 57, 57], [9, 0, 0, 0]), 2);
    expect(tokensOf(shared, 'B')).toEqual([9, 0, 0, 0]);
    expect(shared.activeId).toBe('B');
  });

  it('needs an exact roll to get home, and is won when the last token does', () => {
    const last = table([55, 57, 57, 57], [40, 0, 0, 0]);
    expect(roll(last, 3)).toMatchObject({ activeId: 'B', outcome: null });
    expect(roll(last, 2)).toMatchObject({
      outcome: { type: 'WON', winnerId: 'A' },
      scores: { A: 228, B: 40 },
    });
  });

  it('seats players apart and passes the turn clockwise', () => {
    const seats = (count: number) =>
      ludo.start(['A', 'B', 'C', 'D'].slice(0, count), {}).players.map(({ seat }) => seat);
    expect([2, 3, 4].map(seats)).toEqual([
      [0, 2],
      [0, 1, 2],
      [0, 1, 2, 3],
    ]);
    let state = table(YARD, YARD, YARD);
    const order = [1, 2, 3].map(() => (state = roll(state, 1)).activeId);
    expect(order).toEqual(['B', 'C', 'A']);
  });

  it('moves the leading token for a player who rolled and then waited', () => {
    const state = ludo.timeOut(roll(table([3, 10, 0, 0], YARD), 4));
    expect(tokensOf(state, 'A')).toEqual([3, 14, 0, 0]);
    expect(state.activeId).toBe('B');
  });

  it('puts out a player who misses three turns, and gives the win to the last one left', () => {
    let state = table([20, 0, 0, 0], YARD);
    for (let i = 0; i < 2; i++) state = roll(ludo.timeOut(state), 1);
    expect(state.players[0]).toMatchObject({ missedTurns: 2, out: false });
    expect(ludo.timeOut(state)).toMatchObject({
      outcome: { type: 'WON', winnerId: 'B' },
      scores: { A: 0 },
    });
  });

  it('abandons a match that nobody plays', () => {
    let state = table(YARD, YARD, YARD);
    for (let i = 0; i < 7; i++) state = ludo.timeOut(state);
    expect(state.outcome).toEqual({ type: 'ABANDONED' });
  });

  it('goes on without a player who resigns', () => {
    const state = ludo.act(table([30, 0, 0, 0], YARD, YARD), {
      type: 'RESIGNED',
      playerId: 'A',
    }) as LudoState;
    expect(state).toMatchObject({ activeId: 'B', outcome: null, scores: { A: 0 } });
    expect(roll(roll(state, 1), 1).activeId).toBe('B');
  });

  it('always finishes with sound positions, whatever is rolled', () => {
    const dice = new Dice();
    for (let game = 0; game < 50; game++) {
      let state = ludo.start(['A', 'B', 'C', 'D'], {});
      let turns = 0;
      while (!state.outcome) {
        const before = state;
        state =
          state.die === null ? roll(state, dice.die()) : move(state, movableTokens(state).at(-1)!);
        expect(state.turn).toBe(before.turn + 1);
        expect(++turns).toBeLessThan(5_000);
      }
      const winner = state.outcome.type === 'WON' ? state.outcome.winnerId : '';
      expect(tokensOf(state, winner)).toEqual([57, 57, 57, 57]);
    }
  });
});

describe('ludo matches', () => {
  let app: TestApp;
  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(() => app.reset());
  afterEach(() => void vi.restoreAllMocks());
  afterAll(() => app.close());

  it('plays with dice from the server, and pays by steps after a resignation', async () => {
    const users: SignedInUser[] = [];
    for (const name of ['ada', 'tunde', 'chidi']) users.push(await createSignedInUser(app, name));
    const [ada, ...guests] = users as [SignedInUser, ...SignedInUser[]];
    const room = roomSchema.parse((await ada.post('/rooms', { name: 'Table' })).body);
    for (const guest of guests) {
      await guest.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    }
    const opened = await ada
      .post(`/rooms/${room.id}/matches`, {
        game: 'LUDO',
        playerIds: guests.map(({ id }) => id),
        stake: 100_000,
        prizeSplit: [60, 40],
      })
      .expect(201);
    const { id } = matchViewSchema.parse(opened.body).match!;
    for (const guest of guests) await guest.post(`/matches/${id}/responses`, { accept: true });
    await ada.post(`/matches/${id}/start`).expect(200);

    const ludoNow = async () => {
      const view = await ada.get(`/rooms/${room.id}/matches/latest`);
      return matchViewSchema.parse(view.body).match!;
    };
    const seats = ((await ludoNow()).play as LudoPlayResponse).players;
    const [first, second, third] = seats.map(({ playerId }) =>
      users.find((user) => user.id === playerId)!,
    ) as [SignedInUser, SignedInUser, SignedInUser];

    await second.post(`/matches/${id}/rolls`, { turn: 1 }).expect(403);
    const die = vi.spyOn(app.get(Dice), 'die');
    for (const value of [6, 6, 2]) die.mockReturnValueOnce(value);
    await first.post(`/matches/${id}/rolls`, { turn: 1, die: 6 }).expect(200);
    const rolled = await first.post(`/matches/${id}/rolls`, { turn: 2 }).expect(200);
    const { play } = matchViewSchema.parse(rolled.body).match!;
    expect(play).toMatchObject({ kind: 'LUDO', die: 6, movableTokens: [0, 1, 2, 3], turn: 3 });
    await first.post(`/matches/${id}/token-moves`, { turn: 3, token: 1 }).expect(200);
    // The last roll leaves a choice between two equal tokens, so it moves at once.
    await first.post(`/matches/${id}/rolls`, { turn: 4 }).expect(200);
    expect((await ludoNow()).play).toMatchObject({ activeId: second.id, die: null, turn: 5 });

    await first.post(`/matches/${id}/resignations`).expect(200);
    await third.post(`/matches/${id}/resignations`).expect(200);
    expect(await ludoNow()).toMatchObject({ status: 'FINISHED', winnerId: second.id });
    const wallet = walletSchema.parse((await second.get('/wallet')).body);
    // 60% of 3,000, and the two who resigned share second place.
    expect(wallet.available).toBe(1_000_000 - 100_000 + 180_000);
  });
});
