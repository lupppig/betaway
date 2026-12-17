import { ROUND_SECONDS } from '@betaway/contracts';
import type { Action, BaseState, GameEngine } from './game-engine.js';

/** The match is abandoned when nobody plays this many times in a row. */
const MAX_VOID_TURNS = 2;

export interface RoundResult<Move> {
  round: number;
  tieBreak: boolean;
  void: boolean;
  moves: { playerId: string; move: Move | null; points: number }[];
}

export interface RoundsState<Move> extends BaseState {
  kind: 'ROUNDS';
  totalRounds: number;
  round: number;
  /** Who plays this round: everyone, or only the tied players in a tie-break. */
  contenders: string[];
  /** Secret until the round ends. */
  moves: Record<string, Move>;
  voidTurns: number;
  lastRound: RoundResult<Move> | null;
}

interface RoundsRules<Move> {
  /** The game's move in this action, or null if the action belongs to another game. */
  moveOf(action: Action): Move | null;
  /** The points for one player's move, given every move made in the round, theirs included. */
  score(mine: Move, all: Move[], players: number): number;
}

/**
 * A game in which everyone makes one secret move per round, and only the scoring differs.
 * After the last round, players tied for first play tie-breaks until one leads. Someone who
 * does not move in time scores nothing.
 */
export function roundsGame<Move>(rules: RoundsRules<Move>): GameEngine<RoundsState<Move>> {
  return {
    start: (playerIds, { totalRounds }) => ({
      kind: 'ROUNDS',
      totalRounds: totalRounds!,
      turn: 1,
      round: 1,
      contenders: playerIds,
      moves: {},
      scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
      voidTurns: 0,
      lastRound: null,
      outcome: null,
    }),

    act(state, action) {
      const move = rules.moveOf(action);
      if (move === null || !('turn' in action)) return { refused: 'WRONG_GAME' };
      const { playerId, turn } = action;
      if (state.outcome || turn !== state.turn) return { refused: 'MATCH_CHANGED' };
      if (!state.contenders.includes(playerId)) return { refused: 'NOT_YOUR_TURN' };
      if (state.moves[playerId]) return { refused: 'ALREADY_PLAYED' };

      const next = { ...state, moves: { ...state.moves, [playerId]: move } };
      const everyoneMoved = next.contenders.every((id) => next.moves[id]);
      return everyoneMoved ? endTurn(next, rules) : next;
    },

    timeOut: (state) => (state.outcome ? state : endTurn(state, rules)),

    turnMs: () => ROUND_SECONDS * 1_000,
  };
}

function endTurn<Move>(state: RoundsState<Move>, rules: RoundsRules<Move>): RoundsState<Move> {
  const { contenders, moves, round, totalRounds } = state;
  const all = Object.values(moves);
  const isVoid = all.length === 0;
  const lastRound: RoundResult<Move> = {
    round,
    tieBreak: round > totalRounds,
    void: isVoid,
    moves: contenders.map((playerId) => {
      const move = moves[playerId] ?? null;
      return { playerId, move, points: move ? rules.score(move, all, contenders.length) : 0 };
    }),
  };
  const next = { ...state, turn: state.turn + 1, moves: {}, lastRound };

  if (isVoid) {
    const voidTurns = state.voidTurns + 1;
    const outcome = voidTurns >= MAX_VOID_TURNS ? ({ type: 'ABANDONED' } as const) : null;
    return { ...next, voidTurns, outcome };
  }

  const scores = { ...state.scores };
  for (const { playerId, points } of lastRound.moves) scores[playerId]! += points;
  const scored = { ...next, scores, voidTurns: 0, round: round + 1 };
  if (round < totalRounds) return scored;

  // Only leaders play tie-breaks, so adding their points cannot lift anyone else to first.
  const best = Math.max(...Object.values(scores));
  const leaders = Object.keys(scores).filter((id) => scores[id] === best);
  return leaders.length === 1
    ? { ...scored, outcome: { type: 'WON', winnerId: leaders[0]! } }
    : { ...scored, contenders: leaders };
}
