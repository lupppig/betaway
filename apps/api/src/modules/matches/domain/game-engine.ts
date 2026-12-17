import type { Roll } from './dice-duel.js';
import type { Choice } from './rock-paper-scissors.js';

export type Promotion = 'QUEEN' | 'ROOK' | 'BISHOP' | 'KNIGHT';

/** A move in chess or checkers: where the piece starts, and every square it lands on. */
export type BoardMove = {
  path: string[];
  promotion?: Promotion | undefined;
};

/**
 * Everything a player can do during play. These are stored as JSON in the match's events, so
 * never change old shapes. Dice are rolled by the server before they get here.
 */
export type Action =
  | { type: 'CHOSE'; playerId: string; turn: number; choice: Choice }
  | { type: 'ROLLED'; playerId: string; turn: number; dice: Roll }
  | ({ type: 'MOVED'; playerId: string; turn: number; spentMs: number } & BoardMove)
  | { type: 'DIE_ROLLED'; playerId: string; turn: number; die: number }
  | { type: 'TOKEN_MOVED'; playerId: string; turn: number; token: number }
  | { type: 'DRAW_OFFERED'; playerId: string }
  | { type: 'RESIGNED'; playerId: string };

export type Settings = {
  /** Only for games played in rounds. */
  totalRounds?: number | undefined;
  /** Each player's thinking time. Only for games with clocks. */
  clockMs?: number | undefined;
};

export type GameOutcome =
  { type: 'WON'; winnerId: string } | { type: 'DRAWN' } | { type: 'ABANDONED' };

/** What the state of every game has in common. */
export interface BaseState {
  /** Grows with each stage that has its own time limit. A move names the one it belongs to. */
  turn: number;
  scores: Record<string, number>;
  /** Null while the game goes on. */
  outcome: GameOutcome | null;
}

/**
 * The rules of one game. Engines are pure: the same calls always give the same state, so a
 * match can be replayed from its events. Time reaches them only as `timeOut` and `spentMs`,
 * and chance only as rolled dice.
 */
export interface GameEngine<State extends BaseState> {
  /** The order of the players is the order they play in, where that matters. */
  start(playerIds: string[], settings: Settings): State;
  /** Returns why an action is refused instead of throwing. */
  act(state: State, action: Action): State | MoveRefusal;
  /** The current turn ran out of time. */
  timeOut(state: State): State;
  /** How long the current turn may take. */
  turnMs(state: State): number;
}

export interface MoveRefusal {
  refused: 'NOT_YOUR_TURN' | 'ALREADY_PLAYED' | 'MATCH_CHANGED' | 'WRONG_GAME' | 'ILLEGAL_MOVE';
}
