import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { EsportsError, type EsportsErrorCode } from '../domain/esports-error.js';

const RESPONSES: Record<EsportsErrorCode, { status: HttpStatus; message: string }> = {
  EVENT_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This event does not exist.' },
  MARKET_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This market does not exist.' },
  MARKET_CLOSED: {
    status: HttpStatus.CONFLICT,
    message: 'This market is suspended or closed, so your bet was not placed.',
  },
  ODDS_CHANGED: {
    status: HttpStatus.CONFLICT,
    message: 'Nobody offers these odds any more, so your bet was not placed.',
  },
  OWN_OFFER: {
    status: HttpStatus.CONFLICT,
    message: 'You would be betting against your own offer. Cancel that offer first.',
  },
  BET_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This bet does not exist.' },
  NOTHING_TO_CANCEL: {
    status: HttpStatus.CONFLICT,
    message: 'Nothing is left to cancel. The whole bet is matched, or the offer has ended.',
  },
};

@Catch(EsportsError)
export class EsportsErrorFilter implements ExceptionFilter<EsportsError> {
  catch(error: EsportsError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
