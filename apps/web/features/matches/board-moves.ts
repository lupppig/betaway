import type { BoardMove } from '@betaway/contracts';

/** The legal moves that begin with the squares the player has chosen so far. */
export const movesFrom = (moves: BoardMove[], chosen: string[]): BoardMove[] =>
  moves.filter(({ path }) => chosen.every((square, index) => path[index] === square));

/** The squares that can be chosen next. */
export const nextSquares = (moves: BoardMove[], chosen: string[]): Set<string> =>
  new Set(movesFrom(moves, chosen).flatMap(({ path }) => path[chosen.length] ?? []));

/** The legal moves along exactly these squares. A promotion has one for each piece. */
export const completeMoves = (moves: BoardMove[], chosen: string[]): BoardMove[] =>
  movesFrom(moves, chosen).filter(({ path }) => path.length === chosen.length);
