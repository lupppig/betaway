import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { BettingService } from './application/betting.service.js';
import { EsportsChannel } from './application/esports-channel.js';
import { EsportsFeed } from './application/esports-feed.js';
import { EsportsRepository } from './application/esports.repository.js';
import { EventsService } from './application/events.service.js';
import { FeedClock } from './application/feed-clock.js';
import { PrismaEsportsRepository } from './infrastructure/prisma-esports.repository.js';
import { CombinedFeed } from './infrastructure/combined-feed.js';
import { SportmonksFeed } from './infrastructure/sportmonks/sportmonks-feed.js';
import { SimulatedEsportsFeed } from './infrastructure/simulated-esports-feed.js';
import { SimulatedTraders } from './infrastructure/simulated-traders.js';
import { SocketEsportsChannel } from './infrastructure/socket-esports-channel.js';
import { EsportsController } from './presentation/esports.controller.js';
import { EsportsGateway } from './presentation/esports.gateway.js';

@Module({
  // RoomsModule has the gateway that checks the session of every live connection.
  imports: [AccountsModule, RoomsModule, WalletModule],
  controllers: [EsportsController],
  providers: [
    // Real football with a Sportmonks token, and simulated without. See "Betting exchange" in
    // docs/engineering.md.
    {
      provide: EsportsFeed,
      inject: [ENV, RedisService],
      useFactory: ({ SPORTMONKS_API_TOKEN: token }: Env, redis: RedisService) =>
        token
          ? new CombinedFeed([
              new SportmonksFeed(token, redis),
              new SimulatedEsportsFeed(redis, false),
            ])
          : new SimulatedEsportsFeed(redis),
    },
    { provide: EsportsRepository, useClass: PrismaEsportsRepository },
    { provide: EsportsChannel, useExisting: SocketEsportsChannel },
    BettingService,
    EsportsGateway,
    EventsService,
    FeedClock,
    SimulatedTraders,
    SocketEsportsChannel,
  ],
})
export class EsportsModule {}
