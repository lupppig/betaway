/**
 * The rules of one game. Engines are pure: the same calls always give the same state, so a
 * match can be replayed from its events. Time reaches them only as `timeOut`.
 */
export interface GameEngine<State, Move, Config> {
  start(playerIds: string[], config: Config): State;
  /** Returns why a move is refused instead of throwing. */
  move(state: State, playerId: string, move: Move): State | MoveRefusal;
  /** The current turn ran out of time. */
  timeOut(state: State): State;
  /** Null while the game goes on. */
  outcome(state: State): GameOutcome | null;
}

export interface MoveRefusal {
  refused: 'NOT_YOUR_TURN' | 'ALREADY_CHOSEN' | 'MATCH_CHANGED';
}

export type GameOutcome = { type: 'WON'; winnerId: string } | { type: 'ABANDONED' };
