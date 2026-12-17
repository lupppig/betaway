import { Inject, Injectable } from '@nestjs/common';
import { PROFIT_PERIODS, type ProfitPeriod, type ProfitResponse } from '@betaway/contracts';
import { startOf, summarize } from '../domain/profit.js';
import { ProfitRepository } from './profit.repository.js';

@Injectable()
export class ProfitService {
  constructor(@Inject(ProfitRepository) private readonly profits: ProfitRepository) {}

  async of(userId: string, period: ProfitPeriod, now = new Date()): Promise<ProfitResponse> {
    const steps = { ...PROFIT_PERIODS[period], startsAt: startOf(period, now) };
    return summarize(period, now, await this.profits.groups(userId, steps));
  }
}
