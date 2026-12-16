import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { MatchesModule } from '../matches/matches.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { HostControlsService } from './application/host-controls.service.js';
import { HostControlsController } from './presentation/host-controls.controller.js';

@Module({
  imports: [AccountsModule, RoomsModule, MatchesModule],
  controllers: [HostControlsController],
  providers: [HostControlsService],
})
export class HostControlsModule {}
