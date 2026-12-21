import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { CryptoError, type CryptoErrorCode } from '../domain/crypto-error.js';

const RESPONSES: Record<CryptoErrorCode, { status: HttpStatus; message: string }> = {
  CRYPTO_OFF: { status: HttpStatus.NOT_FOUND, message: 'Crypto deposits are not available.' },
  CRYPTO_NOT_SIMULATED: {
    status: HttpStatus.CONFLICT,
    message: 'Real deposits arrive from the network. They cannot be simulated.',
  },
  CRYPTO_PROVIDER_FAILED: {
    status: HttpStatus.BAD_GATEWAY,
    message: 'Crypto deposits are not working right now. Try again in a few minutes.',
  },
};

@Catch(CryptoError)
export class CryptoErrorFilter implements ExceptionFilter<CryptoError> {
  catch(error: CryptoError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
