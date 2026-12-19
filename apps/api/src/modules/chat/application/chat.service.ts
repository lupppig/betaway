import { Inject, Injectable } from '@nestjs/common';
import {
  MESSAGE_PAGE_SIZE,
  type MessagePageResponse,
  type MessageResponse,
  type PostMessageInput,
} from '@betaway/contracts';
import { publicName, type PublicProfile } from '../../accounts/domain/account.js';
import { RoomChannel } from '../../rooms/application/room-channel.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';
import { isHost, namesShown } from '../../rooms/domain/room.js';
import { SafetyService } from '../../safety/application/safety.service.js';
import { ChatError } from '../domain/chat-error.js';
import { canDelete, type Message } from '../domain/message.js';
import { MessageRepository } from './message.repository.js';

/** Every method checks that the user is a member of the room. */
@Injectable()
export class ChatService {
  constructor(
    @Inject(MessageRepository) private readonly messages: MessageRepository,
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(RoomChannel) private readonly channel: RoomChannel,
    @Inject(SafetyService) private readonly safety: SafetyService,
  ) {}

  async list(roomId: string, userId: string, before?: string): Promise<MessagePageResponse> {
    await this.rooms.getOpenRoom(roomId, userId);
    // One more than a page, to learn whether older messages remain.
    const found = await this.messages.list(roomId, before, MESSAGE_PAGE_SIZE + 1);
    const page = found.slice(0, MESSAGE_PAGE_SIZE);
    const authorIds = new Set(page.map(({ authorId }) => authorId));
    const [names, blocked] = await Promise.all([
      this.rooms.namesIn(roomId, [...authorIds]),
      this.safety.blockedIds(userId),
    ]);
    return {
      // Without what people this user blocked wrote. The page may then be short.
      messages: page.toReversed().flatMap((message) => {
        const name = names.get(message.authorId);
        return name === undefined || blocked.has(message.authorId)
          ? []
          : [toResponse(message, name)];
      }),
      next: found.length > page.length ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async post(
    roomId: string,
    author: PublicProfile,
    input: PostMessageInput,
  ): Promise<MessageResponse> {
    const room = await this.rooms.getOpenRoom(roomId, author.id);
    const message = await this.messages.add({ roomId, authorId: author.id, ...input });
    // A resend returns the first message, which must be in this room: never name its author by
    // this room's choice in another room.
    if (message.roomId !== roomId) throw new ChatError('MESSAGE_ID_USED');
    const response = toResponse(message, publicName(author, namesShown(room).has(author.id)));
    // Also when it was sent again, because the first push may have failed. Clients ignore repeats.
    this.channel.publish(message.roomId, { type: 'message.posted', message: response });
    return response;
  }

  /** Deleting a message that is already gone succeeds, so it is safe to try again. */
  async delete(roomId: string, messageId: string, userId: string): Promise<void> {
    const room = await this.rooms.getOpenRoom(roomId, userId);
    const message = await this.messages.find(roomId, messageId);
    if (message) {
      if (!canDelete(message, { id: userId, isHost: isHost(room, userId) })) {
        throw new ChatError('NOT_YOUR_MESSAGE');
      }
      await this.messages.delete(messageId);
    }
    this.channel.publish(roomId, { type: 'message.deleted', messageId });
  }
}

function toResponse(message: Message, name: string): MessageResponse {
  return {
    id: message.id,
    author: { id: message.authorId, name },
    body: message.body,
    postedAt: message.postedAt.toISOString(),
  };
}
