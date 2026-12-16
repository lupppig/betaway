import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { MatchClock } from './application/match-clock.js';
import { MatchRepository } from './application/match.repository.js';
import { MatchesService } from './application/matches.service.js';
import { PrismaMatchRepository } from './infrastructure/prisma-match.repository.js';
import { MatchesController } from './presentation/matches.controller.js';

@Module({
  imports: [AccountsModule, RoomsModule],
  controllers: [MatchesController],
  providers: [
    { provide: MatchRepository, useClass: PrismaMatchRepository },
    MatchClock,
    MatchesService,
  ],
})
export class MatchesModule {}
