import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { MediaServer } from './application/media-server.js';
import { RoomChannel } from './application/room-channel.js';
import { RoomPresence } from './application/room-presence.js';
import { RoomRepository } from './application/room.repository.js';
import { RoomsService } from './application/rooms.service.js';
import { LiveKitMediaServer } from './infrastructure/livekit-media-server.js';
import { PrismaRoomRepository } from './infrastructure/prisma-room.repository.js';
import { RedisRoomPresence } from './infrastructure/redis-room-presence.js';
import { SocketRoomChannel } from './infrastructure/socket-room-channel.js';
import { LiveKitWebhookController } from './presentation/livekit-webhook.controller.js';
import { RoomGateway } from './presentation/room.gateway.js';
import { RoomsController } from './presentation/rooms.controller.js';

@Module({
  imports: [AccountsModule],
  controllers: [RoomsController, LiveKitWebhookController],
  providers: [
    { provide: MediaServer, useClass: LiveKitMediaServer },
    { provide: RoomPresence, useClass: RedisRoomPresence },
    { provide: RoomRepository, useClass: PrismaRoomRepository },
    { provide: RoomChannel, useExisting: SocketRoomChannel },
    RoomGateway,
    RoomsService,
    SocketRoomChannel,
  ],
  exports: [RoomChannel, RoomsService],
})
export class RoomsModule {}
