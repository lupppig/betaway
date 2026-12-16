import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { MatchErrorFilter } from '../../matches/presentation/match-error.filter.js';
import { RoomError } from '../../rooms/domain/room-error.js';
import { RoomErrorFilter } from '../../rooms/presentation/room-error.filter.js';
import { HostControlsService } from '../application/host-controls.service.js';

const roomId = new UuidPipe(() => new RoomError('ROOM_NOT_FOUND'));
const memberId = new UuidPipe(() => new RoomError('MEMBER_NOT_FOUND'));

@Controller('rooms/:roomId')
@UseGuards(SessionGuard)
@UseFilters(MatchErrorFilter, RoomErrorFilter)
export class HostControlsController {
  constructor(@Inject(HostControlsService) private readonly controls: HostControlsService) {}

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  close(@CurrentAccount() host: Account, @Param('roomId', roomId) room: string): Promise<void> {
    return this.controls.close(room, host.id);
  }

  @Delete('members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentAccount() host: Account,
    @Param('roomId', roomId) room: string,
    @Param('userId', memberId) user: string,
  ): Promise<void> {
    return this.controls.remove(room, host.id, user);
  }

  @Delete('bans/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  allowBack(
    @CurrentAccount() host: Account,
    @Param('roomId', roomId) room: string,
    @Param('userId', memberId) user: string,
  ): Promise<void> {
    return this.controls.allowBack(room, host.id, user);
  }
}
