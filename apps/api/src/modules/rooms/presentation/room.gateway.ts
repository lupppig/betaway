import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  type OnGatewayInit,
} from '@nestjs/websockets';
import { FOLLOW_ROOM, followRoomSchema } from '@betaway/contracts';
import cookieParser from 'cookie-parser';
import type { Request } from 'express';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { SessionService } from '../../accounts/application/session.service.js';
import { SessionCookie } from '../../accounts/presentation/session-cookie.js';
import { RoomsService } from '../application/rooms.service.js';
import { RoomError } from '../domain/room-error.js';
import { SocketRoomChannel } from '../infrastructure/socket-room-channel.js';

type UserSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, { userId: string }>;

/** High enough for someone whose connection keeps dropping. */
const FOLLOW_PER_USER: RateLimit = {
  name: 'follow-room-user',
  attempts: 120,
  windowSeconds: 5 * 60,
};

/** Clients only listen here. Everything they do goes through the HTTP endpoints. */
@WebSocketGateway()
export class RoomGateway implements OnGatewayInit<Server> {
  private readonly logger = new Logger(RoomGateway.name);

  constructor(
    @Inject(SocketRoomChannel) private readonly channel: SocketRoomChannel,
    @Inject(RoomsService) private readonly rooms: RoomsService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(SessionCookie) private readonly cookie: SessionCookie,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  afterInit(server: Server): void {
    server.engine.use(cookieParser());
    server.use((socket, next) => {
      this.authenticate(socket as UserSocket).then(
        () => next(),
        () => next(new Error('UNAUTHENTICATED')),
      );
    });
    this.channel.attach(server);
  }

  @SubscribeMessage(FOLLOW_ROOM)
  async follow(
    @ConnectedSocket() socket: UserSocket,
    @MessageBody() body: unknown,
  ): Promise<{ ok: boolean }> {
    const input = followRoomSchema.safeParse(body);
    if (!input.success) return { ok: false };
    const { roomId } = input.data;
    const { userId } = socket.data;
    try {
      await this.limiter.consume(FOLLOW_PER_USER, userId);
      await this.rooms.getOpenRoom(roomId, userId);
      await this.channel.follow(socket, roomId);
      return { ok: true };
    } catch (error) {
      if (!(error instanceof RoomError)) this.logger.warn(`Follow failed: ${String(error)}`);
      return { ok: false };
    }
  }

  private async authenticate(socket: UserSocket): Promise<void> {
    const token = this.cookie.read(socket.request as Request);
    const account = token && (await this.sessions.authenticate(token));
    if (!account) throw new Error('No session');
    socket.data.userId = account.id;
    await this.channel.identify(socket, account.id);
  }
}
