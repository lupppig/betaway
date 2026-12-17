import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { ProfitRepository } from './application/profit.repository.js';
import { ProfitService } from './application/profit.service.js';
import { PrismaProfitRepository } from './infrastructure/prisma-profit.repository.js';
import { ProfitController } from './presentation/profit.controller.js';

@Module({
  imports: [AccountsModule],
  controllers: [ProfitController],
  providers: [{ provide: ProfitRepository, useClass: PrismaProfitRepository }, ProfitService],
})
export class ProfitModule {}
