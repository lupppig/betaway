import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  betsQuerySchema,
  placeBetSchema,
  type BetResponse,
  type BetsQuery,
  type EsportsEventResponse,
  type EsportsEventsResponse,
  type PlaceBetInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { WalletErrorFilter } from '../../wallet/presentation/wallet-error.filter.js';
import { BettingService } from '../application/betting.service.js';
import { EventsService } from '../application/events.service.js';
import { EsportsError } from '../domain/esports-error.js';
import { EsportsErrorFilter } from './esports-error.filter.js';

const eventId = new UuidPipe(() => new EsportsError('EVENT_NOT_FOUND'));
const marketId = new UuidPipe(() => new EsportsError('MARKET_NOT_FOUND'));

const BET_PER_USER: RateLimit = { name: 'bet-user', attempts: 60, windowSeconds: 60 };

/** Betting on esports with test money. Real money needs section 21 of skills.md first. */
@Controller('esports')
@UseFilters(EsportsErrorFilter, WalletErrorFilter)
export class EsportsController {
  constructor(
    @Inject(EventsService) private readonly events: EventsService,
    @Inject(BettingService) private readonly betting: BettingService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  /** Open to visitors, like `events/:id`, so that they can see the odds before joining. */
  @Get('events')
  list(): Promise<EsportsEventsResponse> {
    return this.events.list();
  }

  @Get('events/:id')
  get(@Param('id', eventId) id: string): Promise<EsportsEventResponse> {
    return this.events.show(id);
  }

  /** The player's own latest bets, on one event or on all of them. */
  @Get('bets')
  @UseGuards(SessionGuard)
  bets(
    @CurrentAccount() { id: userId }: Account,
    @Query(new ZodBodyPipe(betsQuerySchema)) query: BetsQuery,
  ): Promise<BetResponse[]> {
    return this.betting.bets(userId, query.eventId);
  }

  /** Answers with the player's bets on the event. */
  @Post('markets/:id/bets')
  @UseGuards(SessionGuard)
  async place(
    @CurrentAccount() { id: userId }: Account,
    @Param('id', marketId) id: string,
    @Body(new ZodBodyPipe(placeBetSchema)) input: PlaceBetInput,
  ): Promise<BetResponse[]> {
    await this.limiter.consume(BET_PER_USER, userId);
    return this.betting.place(id, userId, input);
  }

  /** Takes back the part that nobody has matched. */
  @Delete('bets/:id/offer')
  @UseGuards(SessionGuard)
  async cancel(
    @CurrentAccount() { id: userId }: Account,
    @Param('id', new UuidPipe(() => new EsportsError('BET_NOT_FOUND'))) id: string,
  ): Promise<BetResponse[]> {
    await this.limiter.consume(BET_PER_USER, userId);
    return this.betting.cancel(id, userId);
  }
}
