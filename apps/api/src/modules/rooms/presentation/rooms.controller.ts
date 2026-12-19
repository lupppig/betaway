import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  createRoomSchema,
  inviteTokenSchema,
  showNameSchema,
  type CreateRoomInput,
  type InviteTokenInput,
  type MediaAccessResponse,
  type RoomInvitePreviewResponse,
  type RoomResponse,
  type ShowNameInput,
} from '@betaway/contracts';
import { RateLimiter } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { RoomsService } from '../application/rooms.service.js';
import { RoomError } from '../domain/room-error.js';
import { CREATE_ROOM_PER_USER, JOIN_CALL_PER_USER, USE_INVITE_PER_USER } from './rate-limits.js';
import { RoomErrorFilter } from './room-error.filter.js';
import { toInvitePreviewResponse, toRoomResponse } from './room.response.js';

const roomId = new UuidPipe(() => new RoomError('ROOM_NOT_FOUND'));

@Controller('rooms')
@UseGuards(SessionGuard)
@UseFilters(RoomErrorFilter)
export class RoomsController {
  constructor(
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Post()
  async create(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(createRoomSchema)) { name }: CreateRoomInput,
  ): Promise<RoomResponse> {
    await this.limiter.consume(CREATE_ROOM_PER_USER, account.id);
    return toRoomResponse(await this.rooms.create(name, account.id), account.id);
  }

  @Get()
  async list(@CurrentAccount() account: Account): Promise<RoomResponse[]> {
    const views = await this.rooms.list(account.id);
    return views.map((view) => toRoomResponse(view, account.id));
  }

  // Invite tokens travel in the body, which keeps them out of the API's access logs.

  @Post('invite-previews')
  @HttpCode(HttpStatus.OK)
  async previewInvite(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(inviteTokenSchema)) { token }: InviteTokenInput,
  ): Promise<RoomInvitePreviewResponse> {
    await this.limiter.consume(USE_INVITE_PER_USER, account.id);
    return toInvitePreviewResponse(await this.rooms.previewInvite(token));
  }

  @Post('joins')
  @HttpCode(HttpStatus.OK)
  async join(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(inviteTokenSchema)) { token }: InviteTokenInput,
  ): Promise<RoomResponse> {
    await this.limiter.consume(USE_INVITE_PER_USER, account.id);
    return toRoomResponse(await this.rooms.join(token, account.id), account.id);
  }

  @Get(':id')
  async get(
    @CurrentAccount() account: Account,
    @Param('id', roomId) id: string,
  ): Promise<RoomResponse> {
    return toRoomResponse(await this.rooms.get(id, account.id), account.id);
  }

  @Post(':id/invites')
  async replaceInvite(
    @CurrentAccount() account: Account,
    @Param('id', roomId) id: string,
  ): Promise<RoomResponse> {
    return toRoomResponse(await this.rooms.replaceInvite(id, account.id), account.id);
  }

  @Patch(':id/members/me')
  async showName(
    @CurrentAccount() account: Account,
    @Param('id', roomId) id: string,
    @Body(new ZodBodyPipe(showNameSchema)) { showName }: ShowNameInput,
  ): Promise<RoomResponse> {
    return toRoomResponse(await this.rooms.showName(id, account.id, showName), account.id);
  }

  @Delete(':id/members/me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async leave(@CurrentAccount() account: Account, @Param('id', roomId) id: string): Promise<void> {
    await this.rooms.leave(id, account.id);
  }

  @Post(':id/media-tokens')
  async grantMediaAccess(
    @CurrentAccount() account: Account,
    @Param('id', roomId) id: string,
  ): Promise<MediaAccessResponse> {
    await this.limiter.consume(JOIN_CALL_PER_USER, account.id);
    return this.rooms.grantMediaAccess(id, account);
  }
}
