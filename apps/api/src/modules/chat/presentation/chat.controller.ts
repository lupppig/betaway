import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  messagesQuerySchema,
  postMessageSchema,
  type MessagePageResponse,
  type MessageResponse,
  type MessagesQuery,
  type PostMessageInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { RoomError } from '../../rooms/domain/room-error.js';
import { RoomErrorFilter } from '../../rooms/presentation/room-error.filter.js';
import { ChatService } from '../application/chat.service.js';
import { ChatErrorFilter } from './chat-error.filter.js';

/** A room or message ID that is not a UUID gets the answer of an unknown room. */
const id = new UuidPipe(() => new RoomError('ROOM_NOT_FOUND'));

const POST_PER_USER: RateLimit = { name: 'chat-post-user', attempts: 10, windowSeconds: 10 };

@Controller('rooms/:roomId/messages')
@UseGuards(SessionGuard)
@UseFilters(ChatErrorFilter, RoomErrorFilter)
export class ChatController {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Get()
  list(
    @CurrentAccount() user: Account,
    @Param('roomId', id) roomId: string,
    @Query(new ZodBodyPipe(messagesQuerySchema)) { before }: MessagesQuery,
  ): Promise<MessagePageResponse> {
    return this.chat.list(roomId, user.id, before);
  }

  @Post()
  async post(
    @CurrentAccount() user: Account,
    @Param('roomId', id) roomId: string,
    @Body(new ZodBodyPipe(postMessageSchema)) input: PostMessageInput,
  ): Promise<MessageResponse> {
    await this.limiter.consume(POST_PER_USER, user.id);
    return this.chat.post(roomId, user, input);
  }

  @Delete(':messageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAccount() user: Account,
    @Param('roomId', id) roomId: string,
    @Param('messageId', id) messageId: string,
  ): Promise<void> {
    return this.chat.delete(roomId, messageId, user.id);
  }
}
