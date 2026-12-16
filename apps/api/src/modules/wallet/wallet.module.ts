import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { LedgerRepository } from './application/ledger.repository.js';
import { WalletService } from './application/wallet.service.js';
import { PrismaLedgerRepository } from './infrastructure/prisma-ledger.repository.js';
import { WalletController } from './presentation/wallet.controller.js';

@Module({
  imports: [AccountsModule],
  controllers: [WalletController],
  providers: [{ provide: LedgerRepository, useClass: PrismaLedgerRepository }, WalletService],
  exports: [WalletService],
})
export class WalletModule {}
