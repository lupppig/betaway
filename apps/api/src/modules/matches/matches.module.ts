import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { SafetyModule } from '../safety/safety.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { Dice } from './application/dice.js';
import { LobbyRepository } from './application/lobby.repository.js';
import { LobbyService } from './application/lobby.service.js';
import { MatchClock } from './application/match-clock.js';
import { MatchRepository } from './application/match.repository.js';
import { MatchesService } from './application/matches.service.js';
import { RecordRepository } from './application/record.repository.js';
import { RecordsService } from './application/records.service.js';
import { PrismaLobbyRepository } from './infrastructure/prisma-lobby.repository.js';
import { PrismaMatchRepository } from './infrastructure/prisma-match.repository.js';
import { PrismaRecordRepository } from './infrastructure/prisma-record.repository.js';
import { LobbyController } from './presentation/lobby.controller.js';
import { MatchesController } from './presentation/matches.controller.js';
import { RecordsController } from './presentation/records.controller.js';

@Module({
  imports: [AccountsModule, RoomsModule, SafetyModule, WalletModule],
  controllers: [LobbyController, MatchesController, RecordsController],
  providers: [
    { provide: MatchRepository, useClass: PrismaMatchRepository },
    { provide: RecordRepository, useClass: PrismaRecordRepository },
    { provide: LobbyRepository, useClass: PrismaLobbyRepository },
    LobbyService,
    MatchClock,
    Dice,
    MatchesService,
    RecordsService,
  ],
  exports: [MatchesService],
})
export class MatchesModule {}
