import { boardGame, type BoardRules, type Side } from './board.js';
import type { BoardMove } from './game-engine.js';

/**
 * American checkers (English draughts). Men move and capture forwards, kings move one square
 * in any direction, and a player who can capture must, and must finish the capture.
 *
 * A position is `<board> <side to move> <quiet moves>`. The board has 64 characters from a1
 * to h8: `a` and `A` are a man and a king of the side that moves first, `b` and `B` are the
 * other side's, and `.` is empty.
 */
interface Position {
  board: string;
  side: Side;
  /** Moves in a row without a capture or a man moving. */
  quiet: number;
}

/** The game is drawn after 40 quiet moves by each side. */
const MAX_QUIET = 80;
const MEN = ['a', 'b'] as const;
const KINGS = ['A', 'B'] as const;

const read = (position: string): Position => {
  const [board, side, quiet] = position.split(' ') as [string, string, string];
  return { board, side: side === '0' ? 0 : 1, quiet: Number(quiet) };
};
const write = ({ board, side, quiet }: Position) => `${board} ${side} ${quiet}`;

const nameOf = (index: number) => 'abcdefgh'[index % 8]! + (Math.floor(index / 8) + 1);
const indexOf = (square: string) =>
  'abcdefgh'.indexOf(square[0]!) + (Number(square.slice(1)) - 1) * 8;

const owns = (side: Side, piece: string) => piece === MEN[side] || piece === KINGS[side];

/** The squares one and two steps away on each diagonal the piece may use. */
function* directions(index: number, piece: string): Generator<[near: number, far: number | null]> {
  const [file, rank] = [index % 8, Math.floor(index / 8)];
  const ranks = piece === 'a' ? [1] : piece === 'b' ? [-1] : [1, -1];
  for (const up of ranks) {
    for (const across of [-1, 1]) {
      const at = (steps: number) => {
        const [f, r] = [file + across * steps, rank + up * steps];
        return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : null;
      };
      const near = at(1);
      if (near !== null) yield [near, at(2)];
    }
  }
}

const put = (board: string, index: number, piece: string) =>
  board.slice(0, index) + piece + board.slice(index + 1);

const isLastRank = (index: number, side: Side) => Math.floor(index / 8) === (side === 0 ? 7 : 0);

/** Every way to finish a capture from here, as the squares landed on after `index`. */
function captures(board: string, index: number, piece: string, side: Side): number[][] {
  const found: number[][] = [];
  for (const [near, far] of directions(index, piece)) {
    if (far === null || board[far] !== '.' || !owns(side === 0 ? 1 : 0, board[near]!)) continue;
    const after = put(put(put(board, index, '.'), near, '.'), far, piece);
    // A man that reaches the last rank becomes a king, and its move ends there.
    const crowned = piece === MEN[side] && isLastRank(far, side);
    const onwards = crowned ? [] : captures(after, far, piece, side);
    if (onwards.length === 0) found.push([far]);
    for (const rest of onwards) found.push([far, ...rest]);
  }
  return found;
}

function legalPaths({ board, side }: Position): number[][] {
  const own = [...board].flatMap((piece, index) => (owns(side, piece) ? [{ piece, index }] : []));
  const jumps = own.flatMap(({ piece, index }) =>
    captures(board, index, piece, side).map((path) => [index, ...path]),
  );
  if (jumps.length > 0) return jumps;
  return own.flatMap(({ piece, index }) =>
    [...directions(index, piece)]
      .filter(([near]) => board[near] === '.')
      .map(([near]) => [index, near]),
  );
}

export const checkersRules: BoardRules = {
  start: write({ board: startingBoard(), side: 0, quiet: 0 }),

  legalMoves: (position): BoardMove[] =>
    legalPaths(read(position)).map((path) => ({ path: path.map(nameOf) })),

  play(position, { path, promotion }) {
    const { board, side, quiet } = read(position);
    const wanted = path.map(indexOf);
    const legal = legalPaths({ board, side, quiet }).some(
      (squares) => squares.join() === wanted.join(),
    );
    if (!legal || promotion) return null;

    const [from, to] = [wanted[0]!, wanted.at(-1)!];
    const piece = board[from]!;
    const isCapture = Math.abs(wanted[1]! - from) > 9;
    let next = put(board, from, '.');
    if (isCapture) {
      // The captured piece is halfway between the squares of each jump.
      for (let i = 1; i < wanted.length; i++) {
        next = put(next, (wanted[i - 1]! + wanted[i]!) / 2, '.');
      }
    }
    const isMan = piece === MEN[side];
    next = put(next, to, isMan && isLastRank(to, side) ? KINGS[side] : piece);
    return {
      position: write({
        board: next,
        side: side === 0 ? 1 : 0,
        quiet: isCapture || isMan ? 0 : quiet + 1,
      }),
      notation: path.join(isCapture ? 'x' : '-'),
    };
  },

  ending(position) {
    const state = read(position);
    if (legalPaths(state).length === 0) return { result: 'LOST', reason: 'NO_MOVES' };
    return state.quiet >= MAX_QUIET ? { result: 'DRAWN', reason: 'NO_PROGRESS' } : null;
  },

  repetitionKey: (position) => position.split(' ').slice(0, 2).join(' '),
  canWin: () => true,
  pieces: (position) =>
    [...read(position).board].flatMap((piece, index) => {
      if (piece === '.') return [];
      const side = owns(0, piece) ? 0 : 1;
      return [
        { square: nameOf(index), side, kind: piece === MEN[side] ? 'MAN' : 'CROWNED_MAN' } as const,
      ];
    }),
  inCheck: () => false,
};

/** Twelve men each, on the dark squares of their first three ranks. a1 is dark. */
function startingBoard(): string {
  return Array.from({ length: 64 }, (_, index) => {
    const [file, rank] = [index % 8, Math.floor(index / 8)];
    if ((file + rank) % 2 === 1) return '.';
    return rank < 3 ? 'a' : rank > 4 ? 'b' : '.';
  }).join('');
}

export const checkers = boardGame(checkersRules);
