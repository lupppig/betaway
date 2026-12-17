import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { EventsService } from './events.service.js';

const INTERVAL_MS = 1_000;

/** Reads the feed again and again. Each read starts after the one before it has ended. */
@Injectable()
export class FeedClock implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(FeedClock.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(@Inject(EventsService) private readonly events: EventsService) {}

  onApplicationBootstrap(): void {
    this.schedule();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.tick().finally(() => this.schedule());
    }, INTERVAL_MS);
  }

  private async tick(): Promise<void> {
    try {
      await this.events.poll(new Date());
    } catch (error) {
      this.logger.error(`Esports feed: ${error instanceof Error ? error.message : 'unknown'}`);
    }
  }
}
