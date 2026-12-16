import { Controller, Get, Inject, Param, Query, UseFilters, UseGuards } from '@nestjs/common';
import {
  pastMatchesQuerySchema,
  type PastMatchesQuery,
  type PastMatchPageResponse,
  type PlayerRecordResponse,
} from '@betaway/contracts';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { RoomError } from '../../rooms/domain/room-error.js';
import { RoomErrorFilter } from '../../rooms/presentation/room-error.filter.js';
import { RecordsService } from '../application/records.service.js';

const query = new ZodBodyPipe(pastMatchesQuerySchema);

@Controller()
@UseGuards(SessionGuard)
@UseFilters(RoomErrorFilter)
export class RecordsController {
  constructor(@Inject(RecordsService) private readonly records: RecordsService) {}

  @Get('records/me')
  record(@CurrentAccount() { id }: Account): Promise<PlayerRecordResponse> {
    return this.records.record(id);
  }

  @Get('records/me/matches')
  playerMatches(
    @CurrentAccount() { id }: Account,
    @Query(query) { before }: PastMatchesQuery,
  ): Promise<PastMatchPageResponse> {
    return this.records.playerMatches(id, before);
  }

  @Get('rooms/:roomId/matches')
  roomMatches(
    @CurrentAccount() { id }: Account,
    @Param('roomId', new UuidPipe(() => new RoomError('ROOM_NOT_FOUND'))) room: string,
    @Query(query) { before }: PastMatchesQuery,
  ): Promise<PastMatchPageResponse> {
    return this.records.roomMatches(room, id, before);
  }
}
