import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { AccountError, type AccountErrorCode } from '../domain/account-error.js';

const RESPONSES: Record<AccountErrorCode, { status: HttpStatus } & Omit<ApiErrorBody, 'code'>> = {
  INVALID_CREDENTIALS: {
    status: HttpStatus.UNAUTHORIZED,
    message: 'That email and password do not match. Check both and try again.',
  },
  EMAIL_NOT_VERIFIED: {
    status: HttpStatus.FORBIDDEN,
    message: 'Confirm your email address before signing in.',
  },
  USERNAME_TAKEN: {
    status: HttpStatus.CONFLICT,
    message: 'That username is taken.',
    fields: { username: 'That username is taken. Try another.' },
  },
  INVALID_OR_EXPIRED_LINK: {
    status: HttpStatus.BAD_REQUEST,
    message: 'This link has expired or was already used.',
  },
};

@Catch(AccountError)
export class AccountErrorFilter implements ExceptionFilter<AccountError> {
  catch(error: AccountError, host: ArgumentsHost): void {
    const { status, ...body } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, ...body } satisfies ApiErrorBody);
  }
}
