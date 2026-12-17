import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { WalletError, type WalletErrorCode } from '../domain/wallet-error.js';

const RESPONSES: Record<WalletErrorCode, { status: HttpStatus; message: string }> = {
  INSUFFICIENT_FUNDS: {
    status: HttpStatus.CONFLICT,
    message: 'You do not have enough test money for this stake.',
  },
  TOP_UP_NOT_NEEDED: {
    status: HttpStatus.CONFLICT,
    message: 'You can get more test money once you have less than ₦1,000.',
  },
};

@Catch(WalletError)
export class WalletErrorFilter implements ExceptionFilter<WalletError> {
  catch(error: WalletError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
