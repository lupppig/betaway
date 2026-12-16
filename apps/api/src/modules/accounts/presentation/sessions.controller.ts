import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Post,
  Req,
  Res,
  UseFilters,
} from '@nestjs/common';
import { signInSchema, type AccountResponse, type SignInInput } from '@betaway/contracts';
import type { Request, Response } from 'express';
import { RateLimiter } from '../../../http/rate-limiter.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import { SessionService } from '../application/session.service.js';
import { AccountErrorFilter } from './account-error.filter.js';
import { toAccountResponse } from './account.response.js';
import { SIGN_IN_PER_EMAIL, SIGN_IN_PER_EMAIL_AND_IP, SIGN_IN_PER_IP } from './rate-limits.js';
import { SessionCookie } from './session-cookie.js';

@Controller('sessions')
@UseFilters(AccountErrorFilter)
export class SessionsController {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Post()
  async signIn(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(signInSchema)) input: SignInInput,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccountResponse> {
    await this.limiter.consume(SIGN_IN_PER_IP, ip);
    await this.limiter.consume(SIGN_IN_PER_EMAIL_AND_IP, input.email, ip);
    await this.limiter.consume(SIGN_IN_PER_EMAIL, input.email);
    const { account, token, expiresAt } = await this.sessions.signIn(input);
    this.cookie.set(response, token, expiresAt);
    return toAccountResponse(account);
  }

  /** Succeeds without a session too, so signing out always leaves the user signed out. */
  @Delete('current')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.cookie.read(request);
    if (token) await this.sessions.signOut(token);
    this.cookie.clear(response);
  }
}
