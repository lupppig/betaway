import { Inject, Injectable } from '@nestjs/common';
import { GAME_FORMATS } from '@betaway/contracts';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import {
  RecordRepository,
  type HeadToHead,
  type PageRequest,
  type PastMatch,
  type Totals,
} from '../application/record.repository.js';

@Injectable()
export class PrismaRecordRepository extends RecordRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async totals(userId: string): Promise<Totals> {
    const [totals] = await this.db.$queryRaw<Totals[]>`
      SELECT count(*)::int AS "played",
             (count(*) FILTER (WHERE m."winnerId" = me."userId"))::int AS "won"
      FROM "MatchPlayer" me
      JOIN "Match" m ON m."id" = me."matchId"
      WHERE me."userId" = ${userId}::uuid AND me."status" = 'ACCEPTED' AND m."status" = 'FINISHED'`;
    return totals!;
  }

  async headToHeads(userId: string, limit: number): Promise<HeadToHead[]> {
    return this.db.$queryRaw<HeadToHead[]>`
      SELECT other."userId" AS "opponentId",
             count(*)::int AS "played",
             (count(*) FILTER (WHERE m."winnerId" = me."userId"))::int AS "won",
             (count(*) FILTER (WHERE m."winnerId" = other."userId"))::int AS "lost"
      FROM "MatchPlayer" me
      JOIN "Match" m ON m."id" = me."matchId"
      JOIN "MatchPlayer" other ON other."matchId" = me."matchId" AND other."userId" <> me."userId"
      WHERE me."userId" = ${userId}::uuid AND me."status" = 'ACCEPTED'
        AND other."status" = 'ACCEPTED' AND m."status" = 'FINISHED'
      GROUP BY other."userId"
      ORDER BY "played" DESC, "opponentId"
      LIMIT ${limit}`;
  }

  listForPlayer(userId: string, page: PageRequest): Promise<PastMatch[]> {
    return this.list({ players: { some: { userId, status: 'ACCEPTED' } } }, page);
  }

  listForRoom(roomId: string, page: PageRequest): Promise<PastMatch[]> {
    return this.list({ roomId }, page);
  }

  private async list(
    where: Prisma.MatchWhereInput,
    { before, limit }: PageRequest,
  ): Promise<PastMatch[]> {
    const rows = await this.db.match.findMany({
      where: { ...where, status: 'FINISHED', ...(before && { id: { lt: before } }) },
      orderBy: { id: 'desc' },
      take: limit,
      select: {
        id: true,
        game: true,
        createdAt: true,
        winnerId: true,
        players: {
          where: { status: 'ACCEPTED' },
          orderBy: [{ score: 'desc' }, { userId: 'asc' }],
          select: { userId: true, score: true },
        },
      },
    });
    return rows.map(({ createdAt, ...match }) => ({
      ...match,
      openedAt: createdAt,
      // Only games for two can be drawn. A winner who deleted their account has no player row.
      drawn:
        match.winnerId === null &&
        GAME_FORMATS[match.game].maxPlayers === 2 &&
        match.players.length === 2,
    }));
  }
}
