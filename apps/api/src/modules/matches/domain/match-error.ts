export type MatchErrorCode =
  | 'MATCH_NOT_FOUND'
  | 'MATCH_ALREADY_OPEN'
  | 'MATCH_CHANGED'
  | 'CHALLENGE_TAKEN'
  | 'NOT_ENOUGH_PLAYERS'
  | 'OPPONENT_NOT_IN_ROOM'
  | 'NOT_YOUR_TURN'
  | 'ALREADY_PLAYED'
  | 'WRONG_GAME'
  | 'ILLEGAL_MOVE'
  | 'OPENER_ONLY'
  | 'PLAYER_IN_MATCH'
  | 'MATCH_IN_PROGRESS';

export class MatchError extends Error {
  constructor(readonly code: MatchErrorCode) {
    super(code);
  }
}
