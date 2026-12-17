import { Inject, Injectable } from '@nestjs/common';
import type { PostChallengeInput } from '@betaway/contracts';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { LobbyRepository, type LobbyGame, type Tally } from '../application/lobby.repository.js';

@Injectable()
export class PrismaLobbyRepository extends LobbyRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  async list(
    status: 'INVITING' | 'PLAYING' | 'FINISHED',
    limit: number,
    now: Date,
  ): Promise<LobbyGame[]> {
    const rows = await this.database.client.match.findMany({
      where: {
        status,
        seats: { not: null },
        ...(status === 'INVITING' && { dueAt: { gt: now }, room: { closedAt: null } }),
      },
      orderBy: { id: 'desc' },
      take: limit,
      select: {
        id: true,
        roomId: true,
        game: true,
        rounds: true,
        clockMinutes: true,
        stake: true,
        seats: true,
        winnerId: true,
        dueAt: true,
        openedById: true,
        players: { where: { status: 'ACCEPTED' }, select: { userId: true } },
      },
    });
    return rows.map(({ rounds, openedById, players, seats, ...row }) => ({
      ...row,
      seats: seats!,
      totalRounds: rounds,
      playerIds: [
        openedById,
        ...players.map(({ userId }) => userId).filter((userId) => userId !== openedById),
      ],
    }));
  }

  async findMatching(
    userId: string,
    { game, totalRounds, clockMinutes, seats, stake }: PostChallengeInput,
    limit: number,
    now: Date,
  ): Promise<string[]> {
    const rows = await this.database.client.match.findMany({
      where: {
        status: 'INVITING',
        game,
        seats,
        stake,
        rounds: totalRounds ?? null,
        clockMinutes: clockMinutes ?? null,
        dueAt: { gt: now },
        room: { closedAt: null, bans: { none: { userId } } },
        players: { none: { userId } },
      },
      orderBy: { id: 'asc' },
      take: limit,
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  async tallies(userIds: string[]): Promise<Map<string, Tally>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.database.client.$queryRaw<({ userId: string } & Tally)[]>`
      SELECT p."userId",
        count(*) FILTER (WHERE m."winnerId" = p."userId")::int AS "wins",
        count(*) FILTER (WHERE m."winnerId" <> p."userId")::int AS "losses"
      FROM "MatchPlayer" p JOIN "Match" m ON m."id" = p."matchId"
      WHERE p."userId" = ANY(${userIds}::uuid[]) AND p."status" = 'ACCEPTED'
        AND m."status" = 'FINISHED'
      GROUP BY p."userId"`;
    return new Map(rows.map(({ userId, wins, losses }) => [userId, { wins, losses }]));
  }
}
