import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { MatchRepository, type NewMatch } from '../application/match.repository.js';
import { replay, type Match, type MatchChange, type MatchEvent } from '../domain/match.js';

const WITH_HISTORY = {
  players: { select: { userId: true, status: true, score: true }, orderBy: { userId: 'asc' } },
  events: { select: { payload: true }, orderBy: { sequence: 'asc' } },
} satisfies Prisma.MatchInclude;

type MatchRow = Prisma.MatchGetPayload<{ include: typeof WITH_HISTORY }>;

@Injectable()
export class PrismaMatchRepository extends MatchRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async open({ roomId, openedBy, opponentIds, ...match }: NewMatch): Promise<Match | null> {
    return this.database.transaction(async (tx) => {
      // The unique openRoomId makes this insert do nothing while another match is open.
      const [created] = await tx.match.createManyAndReturn({
        data: [
          {
            roomId,
            openRoomId: roomId,
            openedById: openedBy,
            game: match.game,
            rounds: match.totalRounds,
            clockMinutes: match.clockMinutes,
            stake: match.stake,
            prizeSplit: match.prizeSplit,
            seats: match.seats,
            listed: match.listed,
            dueAt: match.dueAt,
          },
        ],
        skipDuplicates: true,
        select: { id: true },
      });
      if (!created) return null;
      await tx.matchPlayer.createMany({
        data: [
          { matchId: created.id, userId: openedBy, status: 'ACCEPTED' },
          ...opponentIds.map((userId) => ({ matchId: created.id, userId })),
        ],
      });
      const row = await tx.match.findUniqueOrThrow({
        where: { id: created.id },
        include: WITH_HISTORY,
      });
      return toMatch(row);
    });
  }

  async find(matchId: string): Promise<Match | null> {
    const row = await this.db.match.findUnique({ where: { id: matchId }, include: WITH_HISTORY });
    return row && toMatch(row);
  }

  async findOpenId(roomId: string): Promise<string | null> {
    const row = await this.db.match.findUnique({
      where: { openRoomId: roomId },
      select: { id: true },
    });
    return row && row.id;
  }

  async findLatest(roomId: string): Promise<Match | null> {
    const row = await this.db.match.findFirst({
      where: { roomId },
      orderBy: { id: 'desc' },
      include: WITH_HISTORY,
    });
    return row && toMatch(row);
  }

  async change(
    matchId: string,
    decide: (match: Match) => MatchChange | null,
  ): Promise<{ before: Match; after: Match } | null> {
    return this.database.transaction(async (tx) => {
      // Simultaneous choices take turns here, so each one sees the one before it.
      await tx.$queryRaw`SELECT 1 FROM "Match" WHERE "id" = ${matchId}::uuid FOR UPDATE`;
      const row = await tx.match.findUnique({ where: { id: matchId }, include: WITH_HISTORY });
      if (!row) return null;
      const before = toMatch(row);
      const change = decide(before);
      if (!change) return null;

      const { match, event } = change;
      const open = match.status === 'INVITING' || match.status === 'PLAYING';
      await tx.match.update({
        where: { id: matchId },
        data: {
          status: match.status,
          version: match.version,
          dueAt: match.dueAt,
          winnerId: match.winnerId,
          openRoomId: open ? match.roomId : null,
        },
      });
      if (event) {
        await tx.matchEvent.create({
          data: { matchId, sequence: match.version, payload: event },
        });
      }
      // At most 8 players, and usually none of them changed.
      for (const player of match.players) {
        const old = before.players.find(({ userId }) => userId === player.userId);
        if (old?.status === player.status && old.score === player.score) continue;
        const { userId, status, score } = player;
        await tx.matchPlayer.upsert({
          where: { matchId_userId: { matchId, userId } },
          update: { status, score },
          create: { matchId, userId, status, score },
        });
      }
      return { before, after: match };
    });
  }

  async findDue(now: Date, limit: number): Promise<string[]> {
    const rows = await this.db.match.findMany({
      where: { dueAt: { lte: now } },
      orderBy: { dueAt: 'asc' },
      take: limit,
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }
}

function toMatch(row: MatchRow): Match {
  return {
    id: row.id,
    roomId: row.roomId,
    openedBy: row.openedById,
    game: row.game,
    status: row.status,
    totalRounds: row.rounds,
    clockMinutes: row.clockMinutes,
    stake: row.stake,
    prizeSplit: row.prizeSplit,
    seats: row.seats,
    listed: row.listed,
    version: row.version,
    dueAt: row.dueAt,
    winnerId: row.winnerId,
    players: row.players,
    play: replay(
      row.game,
      row.events.map(({ payload }) => payload as unknown as MatchEvent),
    ),
  };
}
