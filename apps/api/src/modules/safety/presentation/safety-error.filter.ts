import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { SafetyError, type SafetyErrorCode } from '../domain/safety-error.js';

const RESPONSES: Record<SafetyErrorCode, { status: HttpStatus; message: string }> = {
  PLAYER_BLOCKED: {
    status: HttpStatus.FORBIDDEN,
    message: 'You and this player have blocked each other or one of you blocked the other.',
  },
  CANNOT_BLOCK_SELF: {
    status: HttpStatus.BAD_REQUEST,
    message: 'You cannot block or report yourself.',
  },
  PLAYER_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This player does not exist.' },
};

@Catch(SafetyError)
export class SafetyErrorFilter implements ExceptionFilter<SafetyError> {
  catch(error: SafetyError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
