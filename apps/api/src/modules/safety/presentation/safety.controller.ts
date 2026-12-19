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
  blockSchema,
  reportSchema,
  type BlockInput,
  type BlockedPlayersResponse,
  type ReportInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { SafetyService } from '../application/safety.service.js';
import { SafetyError } from '../domain/safety-error.js';
import { SafetyErrorFilter } from './safety-error.filter.js';

const BLOCKS_PER_USER: RateLimit = { name: 'block-user', attempts: 30, windowSeconds: 60 };
const REPORTS_PER_USER: RateLimit = { name: 'report-user', attempts: 10, windowSeconds: 3_600 };
const userId = new UuidPipe(() => new SafetyError('PLAYER_NOT_FOUND'));

@Controller()
@UseGuards(SessionGuard)
@UseFilters(SafetyErrorFilter)
export class SafetyController {
  constructor(
    @Inject(SafetyService) private readonly safety: SafetyService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Get('blocks')
  blocked(@CurrentAccount() account: Account): Promise<BlockedPlayersResponse> {
    return this.safety.blocked(account.id);
  }

  @Post('blocks')
  @HttpCode(HttpStatus.NO_CONTENT)
  async block(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(blockSchema)) input: BlockInput,
  ): Promise<void> {
    await this.limiter.consume(BLOCKS_PER_USER, account.id);
    await this.safety.block(account.id, input.userId);
  }

  @Delete('blocks/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unblock(
    @CurrentAccount() account: Account,
    @Param('userId', userId) blockedId: string,
  ): Promise<void> {
    await this.safety.unblock(account.id, blockedId);
  }

  @Post('reports')
  @HttpCode(HttpStatus.NO_CONTENT)
  async report(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(reportSchema)) input: ReportInput,
  ): Promise<void> {
    await this.limiter.consume(REPORTS_PER_USER, account.id);
    await this.safety.report(account.id, input);
  }
}
