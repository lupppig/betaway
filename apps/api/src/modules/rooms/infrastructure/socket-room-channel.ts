import { Injectable } from '@nestjs/common';
import { ROOM_EVENT, type RoomEvent } from '@betaway/contracts';
import type { Server, Socket } from 'socket.io';
import { RoomChannel } from '../application/room-channel.js';

const roomTopic = (roomId: string) => `room:${roomId}`;
const userTopic = (userId: string) => `user:${userId}`;

/** Reaches clients on every API instance, through the Redis adapter. */
@Injectable()
export class SocketRoomChannel extends RoomChannel {
  private server: Server | null = null;

  /** Called by the gateway once the server exists. */
  attach(server: Server): void {
    this.server = server;
  }

  async identify(socket: Socket, userId: string): Promise<void> {
    await socket.join(userTopic(userId));
  }

  async follow(socket: Socket, roomId: string): Promise<void> {
    await socket.join(roomTopic(roomId));
  }

  publish(roomId: string, event: RoomEvent): void {
    this.server?.to(roomTopic(roomId)).emit(ROOM_EVENT, event);
  }

  unfollow(roomId: string, userId?: string): void {
    const topic = roomTopic(roomId);
    this.server?.in(userId ? userTopic(userId) : topic).socketsLeave(topic);
  }
}
