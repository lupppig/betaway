import { Inject, Injectable } from '@nestjs/common';
import type { Message as MessageRow } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { MessageRepository, type NewMessage } from '../application/message.repository.js';
import type { Message } from '../domain/message.js';

@Injectable()
export class PrismaMessageRepository extends MessageRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async add(message: NewMessage): Promise<Message> {
    const { authorId, clientId } = message;
    // Not an upsert, which fails when the same message is sent twice at once.
    const [created] = await this.db.message.createManyAndReturn({
      data: [message],
      skipDuplicates: true,
    });
    const row =
      created ??
      (await this.db.message.findUniqueOrThrow({
        where: { authorId_clientId: { authorId, clientId } },
      }));
    return toMessage(row);
  }

  async find(roomId: string, messageId: string): Promise<Message | null> {
    const row = await this.db.message.findFirst({ where: { id: messageId, roomId } });
    return row && toMessage(row);
  }

  async list(roomId: string, before: string | undefined, limit: number): Promise<Message[]> {
    const rows = await this.db.message.findMany({
      where: { roomId, ...(before && { id: { lt: before } }) },
      orderBy: { id: 'desc' },
      take: limit,
    });
    return rows.map(toMessage);
  }

  async delete(messageId: string): Promise<void> {
    await this.db.message.deleteMany({ where: { id: messageId } });
  }
}

function toMessage({ id, roomId, authorId, body, createdAt }: MessageRow): Message {
  return { id, roomId, authorId, body, postedAt: createdAt };
}
