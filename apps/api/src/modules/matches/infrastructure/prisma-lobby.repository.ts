import { Inject, Injectable } from '@nestjs/common';
import type { PostChallengeInput } from '@betaway/contracts';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import type { MatchStatus } from '../domain/match.js';
import { LobbyRepository, type LobbyGame, type Tally } from '../application/lobby.repository.js';

const GAME_FIELDS = {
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
} satisfies Prisma.MatchSelect;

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
        listed: true,
        ...(status === 'INVITING' && { dueAt: { gt: now }, room: { closedAt: null } }),
      },
      orderBy: { id: 'desc' },
      take: limit,
      select: GAME_FIELDS,
    });
    return rows.map(toGame);
  }

  async find(matchId: string): Promise<(LobbyGame & { status: MatchStatus }) | null> {
    const row = await this.database.client.match.findUnique({
      where: { id: matchId, seats: { not: null } },
      select: { ...GAME_FIELDS, status: true },
    });
    return row && { ...toGame(row), status: row.status };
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
        listed: true,
        game,
        seats,
        stake,
        rounds: totalRounds ?? null,
        clockMinutes: clockMinutes ?? null,
        dueAt: { gt: now },
        room: { closedAt: null, bans: { none: { userId } } },
        // Never their own challenge, and never one with someone either of them has blocked.
        players: {
          none: {
            OR: [
              { userId },
              { user: { blocksMade: { some: { blockedId: userId } } } },
              { user: { blocksReceived: { some: { blockerId: userId } } } },
            ],
          },
        },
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

function toGame({
  rounds,
  openedById,
  players,
  seats,
  ...row
}: Prisma.MatchGetPayload<{ select: typeof GAME_FIELDS }>): LobbyGame {
  return {
    ...row,
    seats: seats!,
    totalRounds: rounds,
    playerIds: [
      openedById,
      ...players.map(({ userId }) => userId).filter((userId) => userId !== openedById),
    ],
  };
}
