import {
  createParamDecorator,
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiException } from '../../../http/api-exception.js';
import { SessionService } from '../application/session.service.js';
import type { Account } from '../domain/account.js';
import { SessionCookie } from './session-cookie.js';

type AuthenticatedRequest = Request & { account: Account };

/** Requires a valid session and makes its account available to `@CurrentAccount()`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.cookie.read(request);
    const account = token && (await this.sessions.authenticate(token));
    if (!account) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, {
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }
    request.account = account;
    return true;
  }
}

/** Like SessionGuard, but lets visitors through. `@CurrentAccount()` is then undefined. */
@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.cookie.read(request);
    const account = token && (await this.sessions.authenticate(token));
    if (account) request.account = account;
    return true;
  }
}

export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Account =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().account,
);
