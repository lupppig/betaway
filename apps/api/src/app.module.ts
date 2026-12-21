import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { OriginGuard } from './http/origin.guard.js';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { ChatModule } from './modules/chat/chat.module.js';
import { EsportsModule } from './modules/esports/esports.module.js';
import { HostControlsModule } from './modules/host-controls/host-controls.module.js';
import { MatchesModule } from './modules/matches/matches.module.js';
import { CryptoModule } from './modules/crypto/crypto.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { ProfitModule } from './modules/profit/profit.module.js';
import { RoomsModule } from './modules/rooms/rooms.module.js';
import { SafetyModule } from './modules/safety/safety.module.js';
import { WalletModule } from './modules/wallet/wallet.module.js';

@Module({
  imports: [
    ConfigModule,
    InfrastructureModule,
    HealthModule,
    AccountsModule,
    RoomsModule,
    WalletModule,
    PaymentsModule,
    CryptoModule,
    ChatModule,
    MatchesModule,
    HostControlsModule,
    EsportsModule,
    ProfitModule,
    SafetyModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: OriginGuard }],
})
export class AppModule {}
