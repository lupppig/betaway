import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { SafetyRepository } from './application/safety.repository.js';
import { SafetyService } from './application/safety.service.js';
import { PrismaSafetyRepository } from './infrastructure/prisma-safety.repository.js';
import { SafetyController } from './presentation/safety.controller.js';

@Module({
  imports: [AccountsModule],
  controllers: [SafetyController],
  providers: [{ provide: SafetyRepository, useClass: PrismaSafetyRepository }, SafetyService],
  exports: [SafetyService],
})
export class SafetyModule {}
