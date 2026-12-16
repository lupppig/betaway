import { Inject, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../../infrastructure/redis/redis.service.js';
import type { CallEvent } from '../application/media-server.js';
import { RoomPresence } from '../application/room-presence.js';

/** Clears rooms whose last events never arrived. */
const EXPIRY_SECONDS = 24 * 60 * 60;

const keyFor = (roomId: string) => `room:${roomId}:connections`;

/**
 * One hash per room, from connection to user. Keying by connection means that a late
 * "disconnected" for an old connection cannot hide a user who has already reconnected.
 */
@Injectable()
export class RedisRoomPresence extends RoomPresence {
  private readonly logger = new Logger(RedisRoomPresence.name);

  constructor(@Inject(RedisService) private readonly redis: RedisService) {
    super();
  }

  async record(event: CallEvent): Promise<void> {
    const key = keyFor(event.roomId);
    const { client } = this.redis;
    if (event.type === 'ended') await client.del(key);
    else if (event.type === 'disconnected') await client.hdel(key, event.connectionId);
    else {
      const results = await client
        .multi()
        .hset(key, event.connectionId, event.userId)
        .expire(key, EXPIRY_SECONDS)
        .exec();
      const error = results?.find(([failure]) => failure)?.[0];
      if (error) throw error;
    }
  }

  async connectedUsers(roomIds: string[]): Promise<Map<string, Set<string>>> {
    const connected = new Map<string, Set<string>>();
    try {
      const pipeline = this.redis.client.pipeline();
      for (const roomId of roomIds) pipeline.hvals(keyFor(roomId));
      const results = (await pipeline.exec()) ?? [];
      results.forEach(([error, userIds], index) => {
        if (!error) connected.set(roomIds[index]!, new Set(userIds as string[]));
      });
    } catch (error) {
      this.logger.warn(`Presence: ${error instanceof Error ? error.message : 'unknown'}`);
    }
    return connected;
  }
}
