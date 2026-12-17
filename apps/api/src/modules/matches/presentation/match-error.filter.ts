import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { MatchError, type MatchErrorCode } from '../domain/match-error.js';

const RESPONSES: Record<MatchErrorCode, { status: HttpStatus; message: string }> = {
  MATCH_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This match does not exist.' },
  MATCH_ALREADY_OPEN: {
    status: HttpStatus.CONFLICT,
    message: 'This room already has an open match. Finish or cancel it first.',
  },
  MATCH_CHANGED: {
    status: HttpStatus.CONFLICT,
    message: 'The match has moved on, so this no longer applies.',
  },
  CHALLENGE_TAKEN: {
    status: HttpStatus.CONFLICT,
    message: 'This challenge is no longer open. Your stake was not taken.',
  },
  NOT_ENOUGH_PLAYERS: {
    status: HttpStatus.CONFLICT,
    message:
      'Not enough players have accepted. You need an opponent, and a player for every prize.',
  },
  OPPONENT_NOT_IN_ROOM: {
    status: HttpStatus.CONFLICT,
    message: 'Someone you challenged is no longer in this room.',
  },
  NOT_YOUR_TURN: { status: HttpStatus.FORBIDDEN, message: 'It is not your turn.' },
  ALREADY_PLAYED: {
    status: HttpStatus.CONFLICT,
    message: 'You have already done this.',
  },
  WRONG_GAME: { status: HttpStatus.CONFLICT, message: 'This match is a different game.' },
  ILLEGAL_MOVE: { status: HttpStatus.CONFLICT, message: 'The rules do not allow this move.' },
  PLAYER_IN_MATCH: {
    status: HttpStatus.CONFLICT,
    message: 'This player has accepted the current match. You can remove them once it ends.',
  },
  MATCH_IN_PROGRESS: {
    status: HttpStatus.CONFLICT,
    message: 'Players have accepted the current match. You can close the room once it ends.',
  },
  OPENER_ONLY: {
    status: HttpStatus.FORBIDDEN,
    message: 'Only the player who opened the match can do this.',
  },
};

@Catch(MatchError)
export class MatchErrorFilter implements ExceptionFilter<MatchError> {
  catch(error: MatchError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
