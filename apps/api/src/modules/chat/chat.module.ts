import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { SafetyModule } from '../safety/safety.module.js';
import { ChatService } from './application/chat.service.js';
import { MessageRepository } from './application/message.repository.js';
import { PrismaMessageRepository } from './infrastructure/prisma-message.repository.js';
import { ChatController } from './presentation/chat.controller.js';

@Module({
  imports: [AccountsModule, RoomsModule, SafetyModule],
  controllers: [ChatController],
  providers: [{ provide: MessageRepository, useClass: PrismaMessageRepository }, ChatService],
})
export class ChatModule {}
