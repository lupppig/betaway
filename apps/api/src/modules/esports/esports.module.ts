import { Logger, Module } from '@nestjs/common';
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
import { SPORTMONKS_ID } from './infrastructure/sportmonks/fixture.js';
import { SportmonksFeed } from './infrastructure/sportmonks/sportmonks-feed.js';
import { SocketEsportsChannel } from './infrastructure/socket-esports-channel.js';
import { UnclaimedEvents } from './infrastructure/unclaimed-events.js';
import { EsportsController } from './presentation/esports.controller.js';
import { EsportsGateway } from './presentation/esports.gateway.js';

@Module({
  // RoomsModule has the gateway that checks the session of every live connection.
  imports: [AccountsModule, RoomsModule, WalletModule],
  controllers: [EsportsController],
  providers: [
    // Football comes only from Sportmonks. Without a token nothing new arrives: nothing is invented.
    // See "Betting exchange" in docs/engineering.md.
    {
      provide: EsportsFeed,
      inject: [ENV, RedisService],
      useFactory: ({ SPORTMONKS_API_TOKEN: token }: Env, redis: RedisService) => {
        if (!token) {
          new Logger(EsportsModule.name).warn(
            'Football is off: SPORTMONKS_API_TOKEN is not set, so no new matches or scores arrive.',
          );
          return new UnclaimedEvents(() => false);
        }
        return new CombinedFeed([
          new SportmonksFeed(token, redis),
          new UnclaimedEvents((externalId) => externalId.startsWith(SPORTMONKS_ID)),
        ]);
      },
    },
    { provide: EsportsRepository, useClass: PrismaEsportsRepository },
    { provide: EsportsChannel, useExisting: SocketEsportsChannel },
    BettingService,
    EsportsGateway,
    EventsService,
    FeedClock,
    SocketEsportsChannel,
  ],
})
export class EsportsModule {}
