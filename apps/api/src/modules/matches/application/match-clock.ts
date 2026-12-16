import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { MatchRepository } from './match.repository.js';
import { MatchesService } from './matches.service.js';

const INTERVAL_MS = 500;
const BATCH_SIZE = 100;

/**
 * Ends rounds and invitations when their time is up. Deadlines live in the database, so
 * they survive a restart, and every API instance can run this at the same time.
 */
@Injectable()
export class MatchClock implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MatchClock.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(
    @Inject(MatchRepository) private readonly matches: MatchRepository,
    @Inject(MatchesService) private readonly service: MatchesService,
  ) {}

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
      const due = await this.matches.findDue(new Date(), BATCH_SIZE);
      // Each match needs its own transaction, so that one failure cannot hold up the others.
      const results = await Promise.allSettled(due.map((id) => this.service.timeOut(id)));
      for (const result of results) {
        if (result.status === 'rejected') this.report(result.reason);
      }
    } catch (error) {
      this.report(error);
    }
  }

  private report(error: unknown): void {
    this.logger.error(`Match clock: ${error instanceof Error ? error.message : 'unknown'}`);
  }
}
