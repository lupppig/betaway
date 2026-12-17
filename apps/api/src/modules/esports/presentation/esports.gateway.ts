import { Inject } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayInit,
} from '@nestjs/websockets';
import { FOLLOW_EVENT, followEventSchema } from '@betaway/contracts';
import type { Server, Socket } from 'socket.io';
import { SocketEsportsChannel } from '../infrastructure/socket-esports-channel.js';

/** Shares its server with RoomGateway, which checks the session of every connection. */
@WebSocketGateway()
export class EsportsGateway implements OnGatewayInit<Server> {
  constructor(@Inject(SocketEsportsChannel) private readonly channel: SocketEsportsChannel) {}

  afterInit(server: Server): void {
    this.channel.attach(server);
  }

  /** Events are the same for every signed-in user, so there is nothing more to check. */
  @SubscribeMessage(FOLLOW_EVENT)
  async follow(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: unknown,
  ): Promise<{ ok: boolean }> {
    const input = followEventSchema.safeParse(body);
    const { userId } = socket.data as { userId?: string };
    if (!input.success || !userId) return { ok: false };
    await this.channel.follow(socket, input.data.eventId, userId);
    return { ok: true };
  }
}
