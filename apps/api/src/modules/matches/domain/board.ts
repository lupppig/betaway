import { CLOCK_INCREMENT_SECONDS, type BoardEnding } from '@betaway/contracts';
import type { BaseState, BoardMove, GameEngine, GameOutcome } from './game-engine.js';

/** The side that moves first is 0. */
export type Side = 0 | 1;

export interface Piece {
  square: string;
  side: Side;
  kind: 'KING' | 'QUEEN' | 'ROOK' | 'BISHOP' | 'KNIGHT' | 'PAWN' | 'MAN' | 'CROWNED_MAN';
}

/**
 * What differs between chess and checkers. A position is text holding everything the rules
 * need, such as a FEN, and the side to move is part of it.
 */
export interface BoardRules {
  start: string;
  /** Every move the side to move may make. */
  legalMoves(position: string): BoardMove[];
  /** Returns null if the move is illegal. */
  play(position: string, move: BoardMove): { position: string; notation: string } | null;
  /** Whether the side to move has lost, or the position is drawn. */
  ending(position: string): { result: 'LOST' | 'DRAWN'; reason: BoardEnding } | null;
  /** Equal for positions that count as the same one. */
  repetitionKey(position: string): string;
  /** Whether a side has enough pieces to win when the other runs out of time. */
  canWin(position: string, side: Side): boolean;
  pieces(position: string): Piece[];
  inCheck(position: string): boolean;
}

export interface BoardState extends BaseState {
  kind: 'BOARD';
  /** The players, the one who moves first in front. */
  playerIds: [string, string];
  position: string;
  /** Time left for each player when the current turn began. */
  clocks: Record<string, number>;
  moves: string[];
  lastPath: string[] | null;
  /** How often each position has occurred. */
  seen: Record<string, number>;
  drawOfferedBy: string | null;
  ending: BoardEnding | null;
}

const INCREMENT_MS = CLOCK_INCREMENT_SECONDS * 1_000;
/** A position that occurs this often is a draw. */
const MAX_REPETITIONS = 3;

/** Moves alternate, and only a move starts a new turn. */
export const activeId = ({ playerIds, turn }: BoardState): string => playerIds[(turn - 1) % 2]!;

/**
 * A game for two on a board without secrets. Each player has a clock, and a player whose
 * clock runs out loses, unless the other has too few pieces to win.
 */
export function boardGame(rules: BoardRules): GameEngine<BoardState> {
  return {
    start: (playerIds, { clockMs }) => ({
      kind: 'BOARD',
      turn: 1,
      scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
      outcome: null,
      playerIds: [playerIds[0]!, playerIds[1]!],
      position: rules.start,
      clocks: Object.fromEntries(playerIds.map((id) => [id, clockMs!])),
      moves: [],
      lastPath: null,
      seen: { [rules.repetitionKey(rules.start)]: 1 },
      drawOfferedBy: null,
      ending: null,
    }),

    act(state, action) {
      const { playerId } = action;
      if (state.outcome) return { refused: 'MATCH_CHANGED' };
      if (!state.playerIds.includes(playerId)) return { refused: 'NOT_YOUR_TURN' };
      switch (action.type) {
        case 'MOVED': {
          if (action.turn !== state.turn) return { refused: 'MATCH_CHANGED' };
          if (playerId !== activeId(state)) return { refused: 'NOT_YOUR_TURN' };
          const left = state.clocks[playerId]! - action.spentMs;
          // Their time ran out just before the move arrived.
          if (left <= 0) return { refused: 'MATCH_CHANGED' };
          const played = rules.play(state.position, action);
          if (!played) return { refused: 'ILLEGAL_MOVE' };
          return afterMove(state, rules, played, action.path, left + INCREMENT_MS);
        }
        case 'DRAW_OFFERED':
          if (state.drawOfferedBy === playerId) return { refused: 'ALREADY_PLAYED' };
          // Offering a draw to someone who has offered one accepts it.
          return state.drawOfferedBy
            ? end(state, 'AGREEMENT', { type: 'DRAWN' })
            : { ...state, drawOfferedBy: playerId };
        case 'RESIGNED':
          return end(state, 'RESIGNATION', wonBy(opponentOf(state, playerId)));
        default:
          return { refused: 'WRONG_GAME' };
      }
    },

    timeOut(state) {
      if (state.outcome) return state;
      const late = activeId(state);
      const opponent = opponentOf(state, late);
      const side = state.playerIds.indexOf(opponent) as Side;
      const stopped = { ...state, clocks: { ...state.clocks, [late]: 0 } };
      return rules.canWin(state.position, side)
        ? end(stopped, 'TIME', wonBy(opponent))
        : end(stopped, 'INSUFFICIENT_MATERIAL', { type: 'DRAWN' });
    },

    turnMs: (state) => state.clocks[activeId(state)]!,
  };
}

function afterMove(
  state: BoardState,
  rules: BoardRules,
  { position, notation }: { position: string; notation: string },
  path: string[],
  clock: number,
): BoardState {
  const mover = activeId(state);
  const key = rules.repetitionKey(position);
  const times = (state.seen[key] ?? 0) + 1;
  const next: BoardState = {
    ...state,
    turn: state.turn + 1,
    position,
    clocks: { ...state.clocks, [mover]: clock },
    moves: [...state.moves, notation],
    lastPath: path,
    seen: { ...state.seen, [key]: times },
    // Making a move declines the opponent's offer. A player's own offer stays open.
    drawOfferedBy: state.drawOfferedBy === mover ? mover : null,
  };
  const ending = rules.ending(position);
  if (ending) {
    return end(next, ending.reason, ending.result === 'LOST' ? wonBy(mover) : { type: 'DRAWN' });
  }
  return times >= MAX_REPETITIONS ? end(next, 'REPETITION', { type: 'DRAWN' }) : next;
}

function end(state: BoardState, ending: BoardEnding, outcome: GameOutcome): BoardState {
  const scores = outcome.type === 'WON' ? { ...state.scores, [outcome.winnerId]: 1 } : state.scores;
  return { ...state, ending, outcome, scores, drawOfferedBy: null };
}

const wonBy = (winnerId: string): GameOutcome => ({ type: 'WON', winnerId });
const opponentOf = ({ playerIds }: BoardState, playerId: string) =>
  playerIds.find((id) => id !== playerId)!;
