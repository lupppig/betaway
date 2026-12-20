import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  postChallengeSchema,
  type ChallengeResponse,
  type JoinedGameResponse,
  type LobbyResponse,
  type PostChallengeInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import {
  CurrentAccount,
  OptionalSessionGuard,
  SessionGuard,
} from '../../accounts/presentation/session.guard.js';
import { RoomErrorFilter } from '../../rooms/presentation/room-error.filter.js';
import { SafetyErrorFilter } from '../../safety/presentation/safety-error.filter.js';
import { WalletErrorFilter } from '../../wallet/presentation/wallet-error.filter.js';
import { LobbyService } from '../application/lobby.service.js';
import { MatchError } from '../domain/match-error.js';
import { MatchErrorFilter } from './match-error.filter.js';

const matchId = new UuidPipe(() => new MatchError('MATCH_NOT_FOUND'));
const JOIN_PER_USER: RateLimit = { name: 'lobby-user', attempts: 30, windowSeconds: 60 };

/** Games against anyone. Reading the lobby needs no account, and staking does. */
@Controller('lobby')
@UseFilters(MatchErrorFilter, RoomErrorFilter, SafetyErrorFilter, WalletErrorFilter)
export class LobbyController {
  constructor(
    @Inject(LobbyService) private readonly lobby: LobbyService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Get()
  @UseGuards(OptionalSessionGuard)
  list(@CurrentAccount() account: Account | undefined): Promise<LobbyResponse> {
    return this.lobby.list(account?.id);
  }

  /** Open to visitors, because a shared link must show the terms before anyone signs up. */
  @Get('challenges/:id')
  find(@Param('id', matchId) id: string): Promise<ChallengeResponse> {
    return this.lobby.find(id);
  }

  @Post('challenges')
  @UseGuards(SessionGuard)
  async post(
    @CurrentAccount() { id: userId }: Account,
    @Body(new ZodBodyPipe(postChallengeSchema)) input: PostChallengeInput,
  ): Promise<JoinedGameResponse> {
    await this.limiter.consume(JOIN_PER_USER, userId);
    return this.lobby.post(userId, input);
  }

  @Post('challenges/:id/seats')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async take(
    @CurrentAccount() { id: userId }: Account,
    @Param('id', matchId) id: string,
  ): Promise<JoinedGameResponse> {
    await this.limiter.consume(JOIN_PER_USER, userId);
    return this.lobby.take(id, userId);
  }
}
