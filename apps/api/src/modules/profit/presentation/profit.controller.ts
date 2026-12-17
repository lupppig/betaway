import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { profitQuerySchema, type ProfitQuery, type ProfitResponse } from '@betaway/contracts';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { ProfitService } from '../application/profit.service.js';

@Controller('profit')
@UseGuards(SessionGuard)
export class ProfitController {
  constructor(@Inject(ProfitService) private readonly profit: ProfitService) {}

  @Get()
  get(
    @CurrentAccount() { id }: Account,
    @Query(new ZodBodyPipe(profitQuerySchema)) { period }: ProfitQuery,
  ): Promise<ProfitResponse> {
    return this.profit.of(id, period);
  }
}
