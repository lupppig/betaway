import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from './config/config.module.js';
import { HealthModule } from './health/health.module.js';
import { OriginGuard } from './http/origin.guard.js';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { AccountsModule } from './modules/accounts/accounts.module.js';
import { RoomsModule } from './modules/rooms/rooms.module.js';

@Module({
  imports: [ConfigModule, InfrastructureModule, HealthModule, AccountsModule, RoomsModule],
  providers: [{ provide: APP_GUARD, useClass: OriginGuard }],
})
export class AppModule {}
