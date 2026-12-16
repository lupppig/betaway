import { Inject, Injectable } from '@nestjs/common';
import {
  MESSAGE_PAGE_SIZE,
  type MessagePageResponse,
  type MessageResponse,
  type PostMessageInput,
} from '@betaway/contracts';
import { ProfileService } from '../../accounts/application/profile.service.js';
import type { PublicProfile } from '../../accounts/domain/account.js';
import { RoomChannel } from '../../rooms/application/room-channel.js';
import { RoomsService } from '../../rooms/application/rooms.service.js';
import { isHost } from '../../rooms/domain/room.js';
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
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  async list(roomId: string, userId: string, before?: string): Promise<MessagePageResponse> {
    await this.rooms.getOpenRoom(roomId, userId);
    // One more than a page, to learn whether older messages remain.
    const found = await this.messages.list(roomId, before, MESSAGE_PAGE_SIZE + 1);
    const page = found.slice(0, MESSAGE_PAGE_SIZE);
    const authorIds = new Set(page.map(({ authorId }) => authorId));
    const profiles = await this.profiles.findPublic([...authorIds]);
    return {
      messages: page.toReversed().flatMap((message) => {
        const author = profiles.get(message.authorId);
        return author ? [toResponse(message, author)] : [];
      }),
      next: found.length > page.length ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async post(
    roomId: string,
    author: PublicProfile,
    input: PostMessageInput,
  ): Promise<MessageResponse> {
    await this.rooms.getOpenRoom(roomId, author.id);
    const message = await this.messages.add({ roomId, authorId: author.id, ...input });
    const response = toResponse(message, author);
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

function toResponse(message: Message, author: PublicProfile): MessageResponse {
  const { id, username, displayName } = author;
  return {
    id: message.id,
    author: { id, username, displayName },
    body: message.body,
    postedAt: message.postedAt.toISOString(),
  };
}
