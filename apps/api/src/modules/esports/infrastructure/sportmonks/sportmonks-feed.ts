import { Logger } from '@nestjs/common';
import { z } from 'zod';
import type { RedisService } from '../../../../infrastructure/redis/redis.service.js';
import { EsportsFeed } from '../../application/esports-feed.js';
import type { EsportsEvent, FeedEvent } from '../../domain/event.js';
import { fixtureSchema, SPORTMONKS_ID, toFeedEvent } from './fixture.js';

const BASE_URL = 'https://api.sportmonks.com/v3/football';
const INCLUDE = 'participants;scores;state;periods;league';
/**
 * The free plan allows about 180 requests an hour. One request every 30 seconds while a match
 * is on leaves room for the pages and fixtures that are looked up one by one.
 */
const BUSY_EVERY_MS = 30_000;
const QUIET_EVERY_MS = 5 * 60_000;
/** A match is about to start, so the feed is read as often as during one. */
const SOON_MS = 15 * 60_000;
/** Fixtures are not reported once they are this much older than the next read was due. */
const GRACE_MS = 90_000;
const RETRY_MS = 60_000;
const DAYS_BACK = 1;
const DAYS_AHEAD = 3;
const MAX_PAGES = 4;
/** Fixtures that one request can look up by ID. */
const MAX_IDS = 25;
const TIMEOUT_MS = 10_000;
const CACHE_KEY = 'sportmonks:fixtures';
const LOCK_KEY = 'sportmonks:lock';

const pageSchema = z.object({
  data: z.array(z.unknown()),
  pagination: z.object({ has_more: z.boolean() }).nullish(),
});
const errorSchema = z.object({ rate_limit: z.object({ resets_in_seconds: z.int() }).nullish() });

type Cache = {
  fetchedAt: number;
  /** When to try again after a failed request. */
  retryAt: number;
  /** Where the next look-up of old fixtures starts, so that each gets its turn. */
  cursor: number;
  events: (Omit<FeedEvent, 'startsAt'> & { startsAt: string })[];
};

/**
 * Real football fixtures, live scores and results from Sportmonks. Every server shares one copy
 * in Redis, and only one of them asks Sportmonks at a time, so that the plan's limit holds
 * however many servers run.
 */
export class SportmonksFeed extends EsportsFeed {
  private readonly logger = new Logger(SportmonksFeed.name);

  constructor(
    private readonly token: string,
    private readonly redis: RedisService,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    super();
  }

  async read(now: Date, unfinished: EsportsEvent[]): Promise<FeedEvent[]> {
    let cache = await this.load();
    if (this.isDue(cache, now)) cache = (await this.refresh(now, unfinished)) ?? cache;
    // Old scores are worse than none: without reports, betting stops by itself.
    if (!cache || now.getTime() - cache.fetchedAt > everyMs(cache, now) + GRACE_MS) return [];
    return cache.events.map((event) => ({ ...event, startsAt: new Date(event.startsAt) }));
  }

  private isDue(cache: Cache | null, now: Date): boolean {
    if (!cache) return true;
    if (now.getTime() < cache.retryAt) return false;
    return now.getTime() - cache.fetchedAt >= everyMs(cache, now);
  }

  /** Asks Sportmonks, unless another server is already doing it. */
  private async refresh(now: Date, unfinished: EsportsEvent[]): Promise<Cache | null> {
    const { client } = this.redis;
    const locked = await client.set(LOCK_KEY, '1', 'PX', TIMEOUT_MS * (MAX_PAGES + 2), 'NX');
    if (!locked) return null;
    // Another server may have asked while this one waited.
    const cache = await this.load();
    if (!this.isDue(cache, now)) {
      await client.del(LOCK_KEY);
      return cache;
    }
    try {
      const { events, cursor } = await this.fetchEvents(now, unfinished, cache?.cursor ?? 0);
      const next: Cache = {
        fetchedAt: now.getTime(),
        retryAt: 0,
        cursor,
        events: events.map(serialize),
      };
      await this.save(next);
      return next;
    } catch (error) {
      const waitMs = error instanceof RequestError ? error.waitMs : RETRY_MS;
      this.logger.error(`Sportmonks: ${error instanceof Error ? error.message : 'unknown'}`);
      const next: Cache = {
        fetchedAt: cache?.fetchedAt ?? 0,
        retryAt: now.getTime() + waitMs,
        cursor: cache?.cursor ?? 0,
        events: cache?.events ?? [],
      };
      await this.save(next);
      return next;
    } finally {
      await client.del(LOCK_KEY);
    }
  }

  private async fetchEvents(
    now: Date,
    unfinished: EsportsEvent[],
    cursor: number,
  ): Promise<{ events: FeedEvent[]; cursor: number }> {
    const day = (offset: number) =>
      new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
    const fixtures: unknown[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { data, pagination } = await this.get(
        `/fixtures/between/${day(-DAYS_BACK)}/${day(DAYS_AHEAD)}`,
        page,
      );
      fixtures.push(...data);
      if (!pagination?.has_more) break;
    }
    const events = toEvents(fixtures);
    // Bets wait for these, even after they have left the days that are read.
    const reported = new Set(events.map(({ externalId }) => externalId));
    const missing = unfinished
      .map(({ externalId }) => externalId)
      .filter((id) => id.startsWith(SPORTMONKS_ID) && !reported.has(id))
      .map((id) => id.slice(SPORTMONKS_ID.length))
      .toSorted();
    if (missing.length === 0) return { events, cursor: 0 };
    // A few at a time, taking turns, so that every one is looked up however many there are.
    const start = cursor % missing.length;
    const turn = [...missing.slice(start), ...missing.slice(0, start)].slice(0, MAX_IDS);
    const { data } = await this.get(`/fixtures/multi/${turn.join(',')}`);
    events.push(...toEvents(data));
    return { events, cursor: start + turn.length };
  }

  private async get(path: string, page = 1): Promise<z.infer<typeof pageSchema>> {
    const url = new URL(`${BASE_URL}${path}`);
    url.searchParams.set('include', INCLUDE);
    url.searchParams.set('per_page', '50');
    url.searchParams.set('page', String(page));
    // In a header, so that the token is never in a logged address.
    const response = await this.fetchFn(url, {
      headers: { Authorization: this.token, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const resets = errorSchema.safeParse(body).data?.rate_limit?.resets_in_seconds;
      const waitMs = response.status === 429 && resets ? resets * 1000 : RETRY_MS;
      throw new RequestError(`${path.split('/')[1]} answered ${response.status}`, waitMs);
    }
    return pageSchema.parse(body);
  }

  private async load(): Promise<Cache | null> {
    const raw = await this.redis.client.get(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Cache) : null;
  }

  private async save(cache: Cache): Promise<void> {
    await this.redis.client.set(CACHE_KEY, JSON.stringify(cache), 'PX', 24 * 3_600_000);
  }
}

/** How often to ask: often while a match is on or about to start. */
function everyMs(cache: Cache, now: Date): number {
  const isBusy = cache.events.some(
    ({ status, startsAt }) =>
      status === 'LIVE' ||
      (status === 'UPCOMING' && Date.parse(startsAt) - now.getTime() < SOON_MS),
  );
  return isBusy ? BUSY_EVERY_MS : QUIET_EVERY_MS;
}

class RequestError extends Error {
  constructor(
    message: string,
    readonly waitMs: number,
  ) {
    super(message);
  }
}

/** Fixtures that do not have the expected shape are left out, not allowed to stop the rest. */
function toEvents(fixtures: unknown[]): FeedEvent[] {
  return fixtures.flatMap((raw) => {
    const parsed = fixtureSchema.safeParse(raw);
    const event = parsed.success ? toFeedEvent(parsed.data) : null;
    return event ? [event] : [];
  });
}

const serialize = (event: FeedEvent): Cache['events'][number] => ({
  ...event,
  startsAt: event.startsAt.toISOString(),
});
