import { Injectable } from '@nestjs/common';
import { BETS_CHANGED, ESPORTS_EVENT, type EsportsEventResponse } from '@betaway/contracts';
import type { Server, Socket } from 'socket.io';
import { EsportsChannel } from '../application/esports-channel.js';

const eventTopic = (eventId: string) => `esports:${eventId}`;
const bettorTopic = (userId: string) => `bettor:${userId}`;

/** Reaches clients on every API instance, through the Redis adapter. */
@Injectable()
export class SocketEsportsChannel extends EsportsChannel {
  private server: Server | null = null;

  /** Called by the gateway once the server exists. */
  attach(server: Server): void {
    this.server = server;
  }

  async follow(socket: Socket, eventId: string, userId: string): Promise<void> {
    await socket.join([eventTopic(eventId), bettorTopic(userId)]);
  }

  publish(event: EsportsEventResponse): void {
    this.server?.to(eventTopic(event.id)).emit(ESPORTS_EVENT, event);
  }

  betsChanged(userIds: string[]): void {
    if (userIds.length === 0) return;
    this.server?.to(userIds.map(bettorTopic)).emit(BETS_CHANGED);
  }
}
