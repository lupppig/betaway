import {
  Body,
  Controller,
  Delete,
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
  chooseSchema,
  openMatchSchema,
  respondToMatchSchema,
  rollSchema,
  type ChooseInput,
  type MatchViewResponse,
  type OpenMatchInput,
  type RespondToMatchInput,
  type RollInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { RoomError } from '../../rooms/domain/room-error.js';
import { RoomErrorFilter } from '../../rooms/presentation/room-error.filter.js';
import { WalletErrorFilter } from '../../wallet/presentation/wallet-error.filter.js';
import { toMatchViewResponse } from '../application/match.response.js';
import { MatchesService } from '../application/matches.service.js';
import { MatchError } from '../domain/match-error.js';
import { MatchErrorFilter } from './match-error.filter.js';

const roomId = new UuidPipe(() => new RoomError('ROOM_NOT_FOUND'));
const matchId = new UuidPipe(() => new MatchError('MATCH_NOT_FOUND'));

/** Far above what play needs. It stops a script from flooding a room with updates. */
const ACT_PER_USER: RateLimit = { name: 'match-action-user', attempts: 120, windowSeconds: 60 };

@Controller()
@UseGuards(SessionGuard)
@UseFilters(MatchErrorFilter, RoomErrorFilter, WalletErrorFilter)
export class MatchesController {
  constructor(
    @Inject(MatchesService) private readonly matches: MatchesService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  /** The open match, or the last one played. */
  @Get('rooms/:roomId/matches/latest')
  async latest(
    @CurrentAccount() { id: userId }: Account,
    @Param('roomId', roomId) room: string,
  ): Promise<MatchViewResponse> {
    return toMatchViewResponse(await this.matches.latest(room, userId), userId);
  }

  @Post('rooms/:roomId/matches')
  async open(
    @CurrentAccount() { id: userId }: Account,
    @Param('roomId', roomId) room: string,
    @Body(new ZodBodyPipe(openMatchSchema)) input: OpenMatchInput,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.open(room, userId, input), userId);
  }

  @Post('matches/:matchId/responses')
  @HttpCode(HttpStatus.OK)
  async respond(
    @CurrentAccount() { id: userId }: Account,
    @Param('matchId', matchId) match: string,
    @Body(new ZodBodyPipe(respondToMatchSchema)) { accept }: RespondToMatchInput,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.respond(match, userId, accept), userId);
  }

  @Post('matches/:matchId/start')
  @HttpCode(HttpStatus.OK)
  async start(
    @CurrentAccount() { id: userId }: Account,
    @Param('matchId', matchId) match: string,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.start(match, userId), userId);
  }

  @Post('matches/:matchId/choices')
  @HttpCode(HttpStatus.OK)
  async choose(
    @CurrentAccount() { id: userId }: Account,
    @Param('matchId', matchId) match: string,
    @Body(new ZodBodyPipe(chooseSchema)) input: ChooseInput,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.choose(match, userId, input), userId);
  }

  /** Rolls the player's dice. The result is shown once everyone has rolled. */
  @Post('matches/:matchId/rolls')
  @HttpCode(HttpStatus.OK)
  async roll(
    @CurrentAccount() { id: userId }: Account,
    @Param('matchId', matchId) match: string,
    @Body(new ZodBodyPipe(rollSchema)) input: RollInput,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.roll(match, userId, input), userId);
  }

  /** Possible only until the match starts. */
  @Delete('matches/:matchId')
  async cancel(
    @CurrentAccount() { id: userId }: Account,
    @Param('matchId', matchId) match: string,
  ): Promise<MatchViewResponse> {
    await this.limiter.consume(ACT_PER_USER, userId);
    return toMatchViewResponse(await this.matches.cancel(match, userId), userId);
  }
}
