import type { Message } from '../domain/message.js';

export interface NewMessage {
  roomId: string;
  authorId: string;
  clientId: string;
  body: string;
}

export abstract class MessageRepository {
  /** Returns the existing message if this author already used this client ID. */
  abstract add(message: NewMessage): Promise<Message>;
  abstract find(roomId: string, messageId: string): Promise<Message | null>;
  /** The room's messages before this ID, or its newest ones. Newest first. */
  abstract list(roomId: string, before: string | undefined, limit: number): Promise<Message[]>;
  abstract delete(messageId: string): Promise<void>;
}
