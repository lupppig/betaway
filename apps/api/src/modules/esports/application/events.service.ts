import { Inject, Injectable } from '@nestjs/common';
import type { EsportsEventResponse, EsportsEventsResponse } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import { EsportsError } from '../domain/esports-error.js';
import {
  endsOffers,
  isOutdated,
  nextMarket,
  type EsportsEvent,
  type FeedEvent,
} from '../domain/event.js';
import { EsportsChannel } from './esports-channel.js';
import { EsportsFeed } from './esports-feed.js';
import { EsportsRepository } from './esports.repository.js';
import { toEventResponse } from './esports.response.js';
import { returnOffers, settle } from './payouts.js';

const UPCOMING_LIMIT = 16;
const FINISHED_LIMIT = 12;
/** Prices shown for each outcome. */
const DEPTH = 5;

/** Follows the feed, and turns what it reports into suspensions and settlements. */
@Injectable()
export class EventsService {
  /** When someone last looked at the events. Simulated traders rest when nobody does. */
  viewedAt = new Date(0);

  constructor(
    @Inject(EsportsRepository) private readonly esports: EsportsRepository,
    @Inject(EsportsFeed) private readonly feed: EsportsFeed,
    @Inject(EsportsChannel) private readonly channel: EsportsChannel,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  async list(): Promise<EsportsEventsResponse> {
    this.viewedAt = new Date();
    const lists = await this.esports.listEvents({
      upcoming: UPCOMING_LIMIT,
      finished: FINISHED_LIMIT,
    });
    const all = await this.respond([...lists.live, ...lists.upcoming, ...lists.finished]);
    const byId = new Map(all.map((event) => [event.id, event]));
    const pick = (events: EsportsEvent[]) => events.map(({ id }) => byId.get(id)!);
    return {
      live: pick(lists.live),
      upcoming: pick(lists.upcoming),
      finished: pick(lists.finished),
    };
  }

  async get(id: string): Promise<EsportsEventResponse> {
    const event = await this.esports.findEvent(id);
    if (!event) throw new EsportsError('EVENT_NOT_FOUND');
    return (await this.respond([event]))[0]!;
  }

  /** The event for someone who opens it. */
  show(id: string): Promise<EsportsEventResponse> {
    this.viewedAt = new Date();
    return this.get(id);
  }

  async publish(id: string): Promise<void> {
    this.channel.publish(await this.get(id));
  }

  /** Reads the feed once. Several servers can do this at the same time. */
  async poll(now: Date): Promise<void> {
    const reports = await this.feed.read(now, await this.esports.unfinished());
    if (reports.length === 0) return;
    const events = await this.esports.register(reports);
    const changed = reports.flatMap((report, index) => {
      const event = events[index]!;
      return hasNews(event, report) ? [{ id: event.id, report }] : [];
    });
    // Each event has its own transaction, so that one failure cannot hold up the others.
    const results = await Promise.allSettled(
      changed.map(({ id, report }) => this.apply(id, report)),
    );
    const failed = changed.filter((_, index) => results[index]!.status === 'rejected');
    // An event whose news could not be saved must not look up to date.
    const failedIds = new Set(failed.map(({ id }) => id));
    await this.esports.markSeen(
      events.map(({ id }) => id).filter((id) => !failedIds.has(id)),
      now,
    );
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
  }

  /** Saves a report together with the money it moves, or neither. */
  private async apply(id: string, report: FeedEvent): Promise<void> {
    const affected = await this.work.transaction(async () => {
      const event = await this.esports.lockEvent(id);
      if (!event || isOutdated(event, report) || !hasNews(event, report)) return null;
      const markets = event.markets.map((market) => nextMarket(market, report));
      const userIds = new Set<string>();
      for (const [index, after] of markets.entries()) {
        const before = event.markets[index]!;
        if (before.status === 'SETTLED' || before.status === 'VOID') continue;
        if (!endsOffers(event, report, before, after)) continue;
        const holdings = await this.esports.holdings(after.id);
        if (holdings.length === 0) continue;
        await this.esports.closeOffers(after.id);
        const payouts = [returnOffers(after.id, event.version, holdings)];
        if (after.status === 'SETTLED' || after.status === 'VOID') {
          payouts.push(settle(after, holdings));
        }
        for (const { key, kind, payments } of payouts) {
          if (payments.length > 0) await this.wallet.payOut(after.id, key, kind, payments);
        }
        for (const { userId } of holdings) userIds.add(userId);
      }
      await this.esports.updateEvent(id, report, markets);
      return [...userIds];
    });
    if (!affected) return;
    await this.publish(id);
    this.channel.betsChanged(affected);
  }

  private async respond(events: EsportsEvent[]): Promise<EsportsEventResponse[]> {
    const marketIds = events.flatMap(({ markets }) => markets.map(({ id }) => id));
    const book = await this.esports.book(marketIds, DEPTH);
    const now = new Date();
    return events.map((event) => toEventResponse(event, book, this.feed.simulated, now));
  }
}

/** Compares a report with what is saved, so that most reports need no transaction. */
function hasNews(event: EsportsEvent, report: FeedEvent): boolean {
  if (isOutdated(event, report)) return false;
  return (
    event.status !== report.status ||
    event.startsAt.getTime() !== report.startsAt.getTime() ||
    JSON.stringify(event.maps.map(scoreOf)) !== JSON.stringify(report.maps.map(scoreOf)) ||
    JSON.stringify(timeOf(event)) !== JSON.stringify(timeOf(report)) ||
    event.markets.some((market) => nextMarket(market, report).status !== market.status)
  );
}

/** A fixed order of fields, which the database does not keep. */
const timeOf = ({ clock }: Pick<FeedEvent, 'clock'>) =>
  clock && [clock.minute, clock.added, clock.isBreak];
const scoreOf = ({ home, away, winner }: FeedEvent['maps'][number]) => [home, away, winner];
