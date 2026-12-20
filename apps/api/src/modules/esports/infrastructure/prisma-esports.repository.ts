import { Inject, Injectable } from '@nestjs/common';
import type { Outcome } from '@betaway/contracts';
import { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import {
  EsportsRepository,
  type Book,
  type BookLevel,
  type Holding,
  type NewOrder,
  type Order,
  type OrderDetails,
} from '../application/esports.repository.js';
import {
  marketsOf,
  type EsportsEvent,
  type FeedEvent,
  type MapScore,
  type Market,
} from '../domain/event.js';
import { costOf, otherSide, type Offer } from '../domain/order-book.js';

const WITH_MARKETS = {
  markets: {
    select: { id: true, kind: true, map: true, status: true, result: true },
    orderBy: [{ map: 'asc' }, { kind: 'asc' }],
  },
} satisfies Prisma.EsportsEventInclude;

/** Often enough for MAX_SILENCE_MS in domain/event.ts, without a write for each read. */
const SEEN_EVERY_MS = 4_000;
/**
 * Events that an earlier version invented during development may still be saved. They are
 * never listed. Their bets are returned once they are cancelled, see UnclaimedEvents, and
 * stay in My bets marked as simulated.
 */
const RETIRED_ID = 'simulated:';

type EventRow = Prisma.EsportsEventGetPayload<{ include: typeof WITH_MARKETS }>;

@Injectable()
export class PrismaEsportsRepository extends EsportsRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async findEvent(id: string): Promise<EsportsEvent | null> {
    const row = await this.db.esportsEvent.findUnique({ where: { id }, include: WITH_MARKETS });
    return row && toEvent(row);
  }

  async listEvents(limits: { upcoming: number; finished: number }) {
    const list = async (
      status: Prisma.EsportsEventWhereInput['status'],
      order: 'asc' | 'desc',
      take?: number,
    ) => {
      const rows = await this.db.esportsEvent.findMany({
        where: { status: status!, NOT: { externalId: { startsWith: RETIRED_ID } } },
        orderBy: { startsAt: order },
        ...(take && { take }),
        include: WITH_MARKETS,
      });
      return rows.map(toEvent);
    };
    const [live, upcoming, finished] = await Promise.all([
      list('LIVE', 'asc'),
      list('UPCOMING', 'asc', limits.upcoming),
      list({ in: ['FINISHED', 'CANCELLED'] }, 'desc', limits.finished),
    ]);
    return { live, upcoming, finished };
  }

  async register(reports: FeedEvent[]): Promise<EsportsEvent[]> {
    const externalIds = reports.map(({ externalId }) => externalId);
    const find = () =>
      this.db.esportsEvent.findMany({
        where: { externalId: { in: externalIds } },
        include: WITH_MARKETS,
      });
    let rows = await find();
    const known = new Set(rows.map(({ externalId }) => externalId));
    const added = reports.filter(({ externalId }) => !known.has(externalId));
    if (added.length > 0) {
      await this.database.transaction(async (tx) => {
        const created = await tx.esportsEvent.createManyAndReturn({
          data: added.map(({ externalId, game, tournament, home, away, bestOf, startsAt }) => ({
            externalId,
            game,
            tournament,
            home,
            away,
            bestOf,
            startsAt,
            seenAt: new Date(),
          })),
          // Another server may have added them at the same moment.
          skipDuplicates: true,
          select: { id: true, game: true, bestOf: true },
        });
        await tx.market.createMany({
          data: created.flatMap((event) =>
            marketsOf(event).map((market) => ({ ...market, eventId: event.id })),
          ),
        });
      });
      rows = await find();
    }
    const byExternalId = new Map(rows.map((row) => [row.externalId, toEvent(row)]));
    return externalIds.map((externalId) => byExternalId.get(externalId)!);
  }

  async unfinished(): Promise<EsportsEvent[]> {
    const rows = await this.db.esportsEvent.findMany({
      where: { status: { in: ['UPCOMING', 'LIVE'] } },
      include: WITH_MARKETS,
    });
    return rows.map(toEvent);
  }

  async markSeen(ids: string[], now: Date): Promise<void> {
    // Skips events that are being changed. The next read is soon enough for them, and waiting
    // here could block two servers on each other.
    await this.db.$executeRaw`
      UPDATE "EsportsEvent" SET "seenAt" = ${now} WHERE "id" IN (
        SELECT "id" FROM "EsportsEvent"
        WHERE "id" = ANY(${ids}::uuid[]) AND "status" IN ('UPCOMING', 'LIVE')
          AND "seenAt" < ${new Date(now.getTime() - SEEN_EVERY_MS)}
        FOR UPDATE SKIP LOCKED
      )`;
  }

  async lockEvent(id: string): Promise<EsportsEvent | null> {
    await this.db.$queryRaw`SELECT 1 FROM "EsportsEvent" WHERE "id" = ${id}::uuid FOR UPDATE`;
    return this.findEvent(id);
  }

  async updateEvent(id: string, report: FeedEvent, markets: Market[]): Promise<void> {
    await this.db.esportsEvent.update({
      where: { id },
      data: {
        status: report.status,
        startsAt: report.startsAt,
        maps: report.maps,
        clock: report.clock ?? Prisma.DbNull,
        version: { increment: 1 },
      },
    });
    // An event has at most a handful of markets.
    for (const { id: marketId, status, result } of markets) {
      await this.db.market.updateMany({
        where: { id: marketId, status: { not: status } },
        data: { status, result },
      });
    }
  }

  async lockEventOf(marketId: string): Promise<{ event: EsportsEvent; market: Market } | null> {
    const found = await this.db.market.findUnique({
      where: { id: marketId },
      select: { eventId: true },
    });
    const event = found && (await this.lockEvent(found.eventId));
    const market = event?.markets.find(({ id }) => id === marketId);
    return event && market ? { event, market } : null;
  }

  async touch(eventId: string): Promise<void> {
    await this.db.esportsEvent.update({
      where: { id: eventId },
      data: { version: { increment: 1 } },
      select: { id: true },
    });
  }

  async offers(
    marketId: string,
    outcome: Outcome,
    minPrice: number,
    limit: number,
  ): Promise<Offer[]> {
    const rows = await this.db.betOrder.findMany({
      where: { marketId, outcome, open: { gt: 0 }, price: { gte: minPrice } },
      orderBy: [{ price: 'desc' }, { priority: 'asc' }],
      take: limit,
      select: { id: true, userId: true, price: true, open: true },
    });
    return rows.map(({ id, ...offer }) => ({ orderId: id, ...offer }));
  }

  async hasOffer(
    userId: string,
    marketId: string,
    outcome: Outcome,
    minPrice: number,
  ): Promise<boolean> {
    const row = await this.db.betOrder.findFirst({
      where: { userId, marketId, outcome, open: { gt: 0 }, price: { gte: minPrice } },
      select: { id: true },
    });
    return row !== null;
  }

  async place({ fills, ...order }: NewOrder): Promise<string> {
    const { id } = await this.db.betOrder.create({
      data: {
        ...order,
        filled: fills.reduce((sum, { shares }) => sum + shares, 0),
        filledCost: costOf(fills),
      },
      select: { id: true },
    });
    if (fills.length === 0) return id;
    const isHome = order.outcome === 'HOME';
    await this.db.betFill.createMany({
      data: fills.map(({ offer, shares, price }) => ({
        homeOrderId: isHome ? id : offer.orderId,
        awayOrderId: isHome ? offer.orderId : id,
        homePrice: isHome ? price : otherSide(price),
        shares,
      })),
    });
    await this.db.$executeRaw`
      UPDATE "BetOrder" o
      SET "open" = o."open" - f."shares",
          "filled" = o."filled" + f."shares",
          "filledCost" = o."filledCost" + f."shares"::bigint * o."price"
      FROM unnest(${fills.map(({ offer }) => offer.orderId)}::uuid[],
                  ${fills.map(({ shares }) => shares)}::int[]) AS f("id", "shares")
      WHERE o."id" = f."id"`;
    return id;
  }

  findOrder(id: string): Promise<Order | null> {
    return this.db.betOrder.findUnique({ where: { id } });
  }

  findByClientId(userId: string, clientId: string): Promise<Order | null> {
    return this.db.betOrder.findUnique({ where: { userId_clientId: { userId, clientId } } });
  }

  async closeOffers(marketId: string, orderId?: string): Promise<void> {
    await this.db.betOrder.updateMany({
      where: { marketId, open: { gt: 0 }, ...(orderId && { id: orderId }) },
      data: { open: 0 },
    });
  }

  holdings(marketId: string): Promise<Holding[]> {
    return this.db.$queryRaw<Holding[]>`
      SELECT "userId", "outcome"::text AS "outcome",
             sum("filled")::bigint AS "filled",
             sum("filledCost")::bigint AS "filledCost",
             sum("open"::bigint * "price")::bigint AS "openCost"
      FROM "BetOrder" WHERE "marketId" = ${marketId}::uuid
      GROUP BY "userId", "outcome"`;
  }

  async book(marketIds: string[], depth: number): Promise<Book> {
    if (marketIds.length === 0) return { levels: [], matched: new Map() };
    const [levels, matched] = await Promise.all([
      this.db.$queryRaw<(Omit<BookLevel, 'shares'> & { shares: bigint })[]>`
        SELECT "marketId", "outcome"::text AS "outcome", "price", "shares" FROM (
          SELECT "marketId", "outcome", "price", sum("open")::bigint AS "shares",
                 row_number() OVER (PARTITION BY "marketId", "outcome" ORDER BY "price" DESC) AS "rank"
          FROM "BetOrder"
          WHERE "marketId" = ANY(${marketIds}::uuid[]) AND "open" > 0
          GROUP BY "marketId", "outcome", "price"
        ) AS ranked
        WHERE "rank" <= ${depth}
        ORDER BY "price" DESC`,
      this.db.betOrder.groupBy({
        by: ['marketId'],
        where: { marketId: { in: marketIds } },
        _sum: { filledCost: true },
      }),
    ]);
    return {
      levels: levels.map((level) => ({ ...level, shares: Number(level.shares) })),
      matched: new Map(matched.map(({ marketId, _sum }) => [marketId, _sum.filledCost ?? 0n])),
    };
  }

  async orders(
    userId: string,
    eventId: string | undefined,
    limit: number,
  ): Promise<OrderDetails[]> {
    const rows = await this.db.betOrder.findMany({
      where: {
        userId,
        OR: [{ open: { gt: 0 } }, { filled: { gt: 0 } }],
        ...(eventId && { market: { eventId } }),
      },
      orderBy: { id: 'desc' },
      take: limit,
      include: {
        market: {
          include: { event: { select: { id: true, externalId: true, home: true, away: true } } },
        },
      },
    });
    return rows.map(({ market: { event, ...market }, ...order }) => ({ ...order, market, event }));
  }
}

function toEvent({ maps, clock, ...row }: EventRow): EsportsEvent {
  return { ...row, maps: maps as MapScore[], clock: clock as EsportsEvent['clock'] };
}
