import {
  matchViewSchema,
  pastMatchPageSchema,
  playerRecordSchema,
  roomSchema,
  walletSchema,
  type BoardPlayResponse,
  type ErrorCode,
  type MatchResponse,
} from '@betaway/contracts';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { activeId, type BoardRules, type BoardState } from '../src/modules/matches/domain/board.js';
import { checkers, checkersRules } from '../src/modules/matches/domain/checkers.js';
import { chess, chessRules } from '../src/modules/matches/domain/chess.js';
import type { GameEngine, Promotion } from '../src/modules/matches/domain/game-engine.js';
import { act as actInMatch, timeOut, type Match } from '../src/modules/matches/domain/match.js';
import { createSignedInUser, type SignedInUser } from './support/signed-in-user.js';
import { startTestApp, type TestApp } from './support/test-app.js';

const MINUTE = 60_000;

/** Plays moves such as "e2e4" or "e7e8=QUEEN" between A, who moves first, and B. */
function play(engine: GameEngine<BoardState>, moves: string, from?: string): BoardState {
  let state = engine.start(['A', 'B'], { clockMs: 5 * MINUTE });
  if (from) state = { ...state, position: from };
  for (const text of moves.split(' ').filter(Boolean)) state = moved(engine, state, text);
  return state;
}
function act(engine: GameEngine<BoardState>, state: BoardState, text: string, spentMs = 0) {
  const [squares, promotion] = text.split('=') as [string, Promotion | undefined];
  return engine.act(state, {
    type: 'MOVED',
    playerId: activeId(state),
    turn: state.turn,
    spentMs,
    path: squares.match(/../g)!,
    ...(promotion && { promotion }),
  });
}
function moved(engine: GameEngine<BoardState>, state: BoardState, text: string, spentMs = 0) {
  const next = act(engine, state, text, spentMs);
  if ('refused' in next) throw new Error(`${text}: ${next.refused}`);
  return next;
}
/** Counts the positions after this many moves, to compare with published figures. */
function perft(rules: BoardRules, position: string, depth: number): number {
  const moves = rules.legalMoves(position);
  if (depth === 1) return moves.length;
  return moves.reduce(
    (sum, move) => sum + perft(rules, rules.play(position, move)!.position, depth - 1),
    0,
  );
}

describe('chess rules', () => {
  it('finds every legal move', () => {
    expect([1, 2, 3].map((depth) => perft(chessRules, chessRules.start, depth))).toEqual([
      20, 400, 8_902,
    ]);
  });

  it('ends with checkmate', () => {
    const state = play(chess, 'f2f3 e7e5 g2g4 d8h4');
    expect(state).toMatchObject({
      outcome: { type: 'WON', winnerId: 'B' },
      ending: 'CHECKMATE',
      scores: { A: 0, B: 1 },
      moves: ['f3', 'e5', 'g4', 'Qh4#'],
    });
    expect(act(chess, state, 'a2a3')).toEqual({ refused: 'MATCH_CHANGED' });
  });

  it.each([
    ['stalemate', 'f7g6', '7k/5Q2/8/8/8/8/8/K7 w - - 0 1', 'STALEMATE'],
    ['too few pieces', 'a1b2', '7k/8/8/8/8/8/1n6/K7 w - - 0 1', 'INSUFFICIENT_MATERIAL'],
    ['50 moves by each side', 'a1a2', '7k/8/8/8/8/8/7R/K7 w - - 99 90', 'NO_PROGRESS'],
  ])('draws by %s', (_, move, position, ending) => {
    expect(play(chess, move, position)).toMatchObject({ outcome: { type: 'DRAWN' }, ending });
  });

  it('draws when a position occurs three times', () => {
    const shuffle = 'g1f3 g8f6 f3g1 f6g8';
    expect(play(chess, shuffle).outcome).toBeNull();
    expect(play(chess, `${shuffle} ${shuffle}`)).toMatchObject({
      outcome: { type: 'DRAWN' },
      ending: 'REPETITION',
    });
  });

  it('makes a promotion say which piece', () => {
    const position = '7k/P7/8/8/8/8/8/K7 w - - 0 1';
    const start = play(chess, '', position);
    expect(act(chess, start, 'a7a8')).toEqual({ refused: 'ILLEGAL_MOVE' });
    expect(play(chess, 'a7a8=KNIGHT', position).moves).toEqual(['a8=N']);
    expect(act(chess, play(chess, ''), 'e2e4=QUEEN')).toEqual({ refused: 'ILLEGAL_MOVE' });
  });

  it('charges the clock, adds the increment, and refuses a move after the time', () => {
    const start = play(chess, '');
    const state = moved(chess, start, 'e2e4', 10_000);
    expect(state.clocks).toEqual({ A: 5 * MINUTE - 8_000, B: 5 * MINUTE });
    expect(chess.turnMs(moved(chess, state, 'e7e5'))).toBe(5 * MINUTE - 8_000);
    expect(act(chess, start, 'e2e4', 5 * MINUTE)).toEqual({ refused: 'MATCH_CHANGED' });
  });

  it('gives the win to the opponent when time runs out, unless they cannot win', () => {
    expect(chess.timeOut(play(chess, 'e2e4'))).toMatchObject({
      outcome: { type: 'WON', winnerId: 'A' },
      ending: 'TIME',
      clocks: { B: 0 },
    });
    for (const [pieces, outcome] of [
      ['7k/8/8/8/8/8/R7/K7', 'DRAWN'],
      ['6nk/8/8/8/8/8/R7/K7', 'DRAWN'],
      ['7k/p7/8/8/8/8/R7/K7', 'WON'],
      ['5bnk/8/8/8/8/8/R7/K7', 'WON'],
    ]) {
      const late = play(chess, '', `${pieces} w - - 0 1`);
      expect(chess.timeOut(late).outcome?.type).toBe(outcome);
    }
  });

  it('refuses a draw or resignation after the time, which has already decided the game', () => {
    const dueAt = new Date();
    const match: Match = {
      id: 'match',
      roomId: 'room',
      openedBy: 'A',
      game: 'CHESS',
      status: 'PLAYING',
      totalRounds: null,
      clockMinutes: 5,
      stake: 0n,
      prizeSplit: [100],
      seats: null,
      listed: false,
      version: 3,
      dueAt,
      winnerId: null,
      players: ['A', 'B'].map((userId) => ({ userId, status: 'ACCEPTED', score: 0 })),
      play: { ...play(chess, 'e2e4'), drawOfferedBy: 'A' },
    };
    const draw = { type: 'DRAW_OFFERED', playerId: 'B' } as const;
    expect(() => actInMatch(match, draw, dueAt)).toThrow('MATCH_CHANGED');
    expect(() => actInMatch(match, { ...draw, type: 'RESIGNED' }, dueAt)).toThrow('MATCH_CHANGED');
    expect(timeOut(match, dueAt)?.match).toMatchObject({ status: 'FINISHED', winnerId: 'A' });
    const inTime = new Date(dueAt.getTime() - 1);
    expect(actInMatch(match, draw, inTime).match).toMatchObject({ winnerId: null });
  });

  it('draws by agreement, and a move declines the offer', () => {
    const offer = (state: BoardState, playerId: string) =>
      chess.act(state, { type: 'DRAW_OFFERED', playerId }) as BoardState;
    const offered = offer(play(chess, 'e2e4'), 'A');
    expect(offered).toMatchObject({ drawOfferedBy: 'A', outcome: null, turn: 2 });
    expect(offer(offered, 'A')).toEqual({ refused: 'ALREADY_PLAYED' });
    expect(offer(offered, 'B')).toMatchObject({ outcome: { type: 'DRAWN' }, ending: 'AGREEMENT' });
    expect(moved(chess, offered, 'e7e5').drawOfferedBy).toBeNull();
    const before = offer(play(chess, ''), 'A');
    expect(moved(chess, before, 'e2e4').drawOfferedBy).toBe('A');
  });
});

describe('checkers rules', () => {
  /** A position from its pieces, such as "a:c3 B:d4", with A to move. */
  function position(pieces: string, side = 0, quiet = 0): string {
    const board = Array.from({ length: 64 }, () => '.');
    for (const text of pieces.split(' ')) {
      const [piece, square] = text.split(':') as [string, string];
      board['abcdefgh'.indexOf(square[0]!) + (Number(square[1]) - 1) * 8] = piece;
    }
    return `${board.join('')} ${side} ${quiet}`;
  }
  const paths = (text: string) => checkersRules.legalMoves(text).map(({ path }) => path.join(''));

  it('finds every legal move', () => {
    const counts = [1, 2, 3, 4, 5, 6].map((depth) =>
      perft(checkersRules, checkersRules.start, depth),
    );
    expect(counts).toEqual([7, 49, 302, 1_469, 7_361, 36_768]);
  });

  it('makes a player capture, and finish the capture', () => {
    const text = position('a:c3 a:g1 b:d4 b:d6 b:h8');
    expect(paths(text)).toEqual(['c3e5c7']);
    const start = play(checkers, '', text);
    expect(act(checkers, start, 'g1h2')).toEqual({ refused: 'ILLEGAL_MOVE' });
    expect(act(checkers, start, 'c3e5')).toEqual({ refused: 'ILLEGAL_MOVE' });
    const state = moved(checkers, start, 'c3e5c7');
    expect(state.moves).toEqual(['c3xe5xc7']);
    expect(checkersRules.pieces(state.position).map(({ square }) => square)).toEqual([
      'g1',
      'c7',
      'h8',
    ]);
  });

  it('crowns a man on the last rank and ends its move there', () => {
    // From c7, the new king could otherwise go on to capture d6.
    const state = play(checkers, 'a6c8', position('a:a6 b:b7 b:d7'));
    expect(state.outcome).toBeNull();
    expect(checkersRules.pieces(state.position)).toContainEqual({
      square: 'c8',
      side: 0,
      kind: 'CROWNED_MAN',
    });
  });

  it('lets only kings move backwards', () => {
    expect(paths(position('a:d4 b:h8')).toSorted()).toEqual(['d4c5', 'd4e5']);
    expect(paths(position('A:d4 b:h8')).toSorted()).toEqual(['d4c3', 'd4c5', 'd4e3', 'd4e5']);
  });

  it('is lost by a player without pieces, or without a move', () => {
    const won = { outcome: { type: 'WON', winnerId: 'A' }, ending: 'NO_MOVES' };
    expect(play(checkers, 'c3e5', position('a:c3 b:d4'))).toMatchObject(won);
    expect(play(checkers, 'd2c3', position('b:a3 a:b2 a:c1 a:d2'))).toMatchObject(won);
  });

  it('is drawn after 40 moves by each side without progress', () => {
    const state = play(checkers, 'a1b2', position('A:a1 B:h8', 0, 79));
    expect(state).toMatchObject({ outcome: { type: 'DRAWN' }, ending: 'NO_PROGRESS' });
  });
});

describe('chess and checkers matches', () => {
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
    for (const guest of [tunde, chidi]) {
      await guest.post('/rooms/joins', { token: room.invite!.token }).expect(200);
    }
    roomId = room.id;
  });
  afterAll(() => app.close());

  const matchOf = (response: Response) => matchViewSchema.parse(response.body).match!;
  const boardOf = (match: MatchResponse) => match.play as BoardPlayResponse;
  const latest = async () => matchOf(await chidi.get(`/rooms/${roomId}/matches/latest`));
  const expectError = (response: Response, status: number, code: ErrorCode) => {
    expect(response.status).toBe(status);
    expect(response.body).toMatchObject({ code });
  };
  async function start(game = 'CHESS', stake = 100_000) {
    const terms = { game, clockMinutes: 5, playerIds: [tunde.id], stake, prizeSplit: [70, 30] };
    const opened = await ada.post(`/rooms/${roomId}/matches`, terms).expect(201);
    const { id } = matchOf(opened);
    await tunde.post(`/matches/${id}/responses`, { accept: true }).expect(200);
    const match = matchOf(await ada.post(`/matches/${id}/start`).expect(200));
    // Who moves first is random.
    const [first, second] = boardOf(match).sides.map(({ playerId }) =>
      playerId === ada.id ? ada : tunde,
    ) as [SignedInUser, SignedInUser];
    return { id, first, second, match };
  }
  const move = (user: SignedInUser, id: string, turn: number, text: string) =>
    user.post(`/matches/${id}/moves`, { turn, move: { path: text.match(/../g) } });
  const available = async (user: SignedInUser) =>
    walletSchema.parse((await user.get('/wallet')).body).available;

  it('plays a staked game of chess and pays the prizes', async () => {
    const { id, first, second, match } = await start();
    expect(boardOf(match).sides.map(({ colour }) => colour)).toEqual(['LIGHT', 'DARK']);
    expect(boardOf(match).legalMoves).toHaveLength(20);
    const moves = ['f2f3', 'e7e5', 'g2g4', 'd8h4'];
    for (const [index, text] of moves.entries()) {
      await move(index % 2 ? second : first, id, index + 1, text).expect(200);
    }
    const final = await latest();
    expect(final).toMatchObject({ status: 'FINISHED', winnerId: second.id, drawn: false });
    expect(boardOf(final)).toMatchObject({ ending: 'CHECKMATE', inCheck: true, legalMoves: [] });
    expect(await available(second)).toBe(1_000_000 + 40_000);
    expect(await available(first)).toBe(1_000_000 - 40_000);
  });

  it('returns both stakes after a draw, and records it as one', async () => {
    const { id, first, second } = await start();
    await first.post(`/matches/${id}/draw-offers`).expect(200);
    expect(boardOf(await latest()).drawOfferedBy).toBe(first.id);
    await second.post(`/matches/${id}/draw-offers`).expect(200);
    expect(await latest()).toMatchObject({ status: 'FINISHED', winnerId: null, drawn: true });
    for (const user of [first, second]) expect(await available(user)).toBe(1_000_000);
    const past = pastMatchPageSchema.parse((await chidi.get(`/rooms/${roomId}/matches`)).body);
    expect(past.matches[0]).toMatchObject({ game: 'CHESS', drawn: true, winnerId: null });
    const record = playerRecordSchema.parse((await ada.get('/records/me')).body);
    expect(record).toMatchObject({ played: 1, won: 0, opponents: [{ won: 0, lost: 0 }] });
  });

  it('refuses moves out of turn, illegal ones, and those of people who only watch', async () => {
    const { id, first, second } = await start();
    expectError(await move(second, id, 1, 'e7e5'), 403, 'NOT_YOUR_TURN');
    expectError(await move(first, id, 1, 'e2e5'), 409, 'ILLEGAL_MOVE');
    expectError(await move(chidi, id, 1, 'e2e4'), 403, 'NOT_YOUR_TURN');
    expectError(await chidi.post(`/matches/${id}/resignations`), 403, 'NOT_YOUR_TURN');
    expectError(await move(first, id, 1, 'z9e4'), 400, 'VALIDATION_FAILED');
    expectError(await first.post(`/matches/${id}/rolls`, { turn: 1 }), 409, 'WRONG_GAME');
    // The same move sent five times at once counts once.
    const sent = await Promise.all(Array.from({ length: 5 }, () => move(first, id, 1, 'e2e4')));
    expect(sent.map(({ status }) => status).toSorted()).toEqual([200, 409, 409, 409, 409]);
    expect(boardOf(await latest()).moves).toEqual(['e4']);
  });

  it('ends a game of checkers when the clock of the player to move runs out', async () => {
    const { id, first, second, match } = await start('CHECKERS');
    expect(boardOf(match).sides.map(({ colour }) => colour)).toEqual(['DARK', 'LIGHT']);
    await move(first, id, 1, 'c3d4').expect(200);
    await app.database.match.update({ where: { id }, data: { dueAt: new Date() } });
    await expect.poll(async () => (await latest()).status, { timeout: 5_000 }).toBe('FINISHED');
    const final = await latest();
    expect(final.winnerId).toBe(first.id);
    const loser = boardOf(final).sides.find(({ playerId }) => playerId === second.id);
    expect(loser?.clockMs).toBe(0);
  });

  it('ends when a player resigns, even when it is not their turn', async () => {
    const { id, first, second } = await start('CHECKERS');
    await second.post(`/matches/${id}/resignations`).expect(200);
    expect(await latest()).toMatchObject({ winnerId: first.id });
    expectError(await first.post(`/matches/${id}/resignations`), 409, 'MATCH_CHANGED');
  });

  it('opens only with the settings and players that the game allows', async () => {
    const open = (terms: object) =>
      ada.post(`/rooms/${roomId}/matches`, { playerIds: [tunde.id], ...terms });
    for (const terms of [
      { game: 'CHESS' },
      { game: 'CHESS', clockMinutes: 4 },
      { game: 'CHESS', clockMinutes: 5, totalRounds: 3 },
      { game: 'CHESS', clockMinutes: 5, playerIds: [tunde.id, chidi.id] },
      { game: 'DICE_DUEL', clockMinutes: 5 },
      { game: 'LUDO', totalRounds: 3 },
    ]) {
      expectError(await open(terms), 400, 'VALIDATION_FAILED');
    }
  });
});
