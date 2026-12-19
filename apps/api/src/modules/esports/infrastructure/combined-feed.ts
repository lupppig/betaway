import { Logger } from '@nestjs/common';
import { EsportsFeed } from '../application/esports-feed.js';
import type { EsportsEvent, FeedEvent } from '../domain/event.js';

/** Several feeds as one. Each reports its own events, and one that fails stops no other. */
export class CombinedFeed extends EsportsFeed {
  private readonly logger = new Logger(CombinedFeed.name);

  constructor(private readonly feeds: EsportsFeed[]) {
    super();
  }

  async read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]> {
    const results = await Promise.allSettled(this.feeds.map((feed) => feed.read(now, unfinished)));
    return results.flatMap((result) => {
      if (result.status === 'fulfilled') return result.value;
      const reason: unknown = result.reason;
      this.logger.error(`Feed: ${reason instanceof Error ? reason.message : 'unknown'}`);
      return [];
    });
  }
}
