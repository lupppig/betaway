export type SafetyErrorCode = 'PLAYER_BLOCKED' | 'CANNOT_BLOCK_SELF' | 'PLAYER_NOT_FOUND';

export class SafetyError extends Error {
  constructor(readonly code: SafetyErrorCode) {
    super(code);
  }
}
