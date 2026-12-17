import { Inject, Injectable } from '@nestjs/common';
import { CURRENCY } from '@betaway/contracts';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { ProfitRepository, type Steps } from '../application/profit.repository.js';
import type { ProfitGroup } from '../domain/profit.js';

type Amount = 'staked' | 'profit' | 'best' | 'worst';
type Row = Omit<ProfitGroup, Amount> & Record<Amount, bigint>;

@Injectable()
export class PrismaProfitRepository extends ProfitRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  async groups(userId: string, { startsAt, steps, stepSeconds }: Steps): Promise<ProfitGroup[]> {
    // A pot is emptied when its match or market is decided, so an empty one is final. What a
    // player took out of it minus what they put in is their result.
    const rows = await this.database.client.$queryRaw<Row[]>`
      WITH "result" AS (
        SELECT t."matchId" AS "id", sum(e."amount") AS "profit",
               -- A returned part of a stake was never at risk.
               -sum(e."amount") FILTER (WHERE t."kind" IN ('STAKE', 'RETURN')) AS "staked"
        FROM "LedgerAccount" mine
        JOIN "LedgerEntry" e ON e."accountId" = mine."id"
        JOIN "LedgerTransaction" t ON t."id" = e."transactionId"
        JOIN "LedgerAccount" pot ON pot."ownerId" = t."matchId" AND pot."kind" = 'POT'
          AND pot."currency" = mine."currency" AND pot."balance" = 0
        WHERE mine."kind" = 'PLAYER' AND mine."ownerId" = ${userId}::uuid
          AND mine."currency" = ${CURRENCY}::"Currency"
        GROUP BY t."matchId"
        HAVING sum(e."amount") <> 0
      ), "placed" AS (
        SELECT r.*, coalesce(m."game"::text, event."game"::text) AS "game",
               extract(epoch FROM last."settledAt" - ${startsAt}::timestamptz) AS "seconds"
        FROM "result" r
        -- A loser has no entry of their own for the result, so its time comes from the pot.
        CROSS JOIN LATERAL (
          SELECT max(t."createdAt") AS "settledAt" FROM "LedgerTransaction" t
          WHERE t."matchId" = r."id"
        ) last
        LEFT JOIN "Match" m ON m."id" = r."id"
        LEFT JOIN "Market" market ON market."id" = r."id"
        LEFT JOIN "EsportsEvent" event ON event."id" = market."eventId"
      )
      SELECT CASE WHEN "seconds" >= 0
                    THEN least(floor("seconds" / ${stepSeconds}::int), ${steps}::int - 1)::int
                  WHEN "seconds" >= -${steps * stepSeconds}::int THEN -1
                  ELSE -2 END AS "step",
             "game",
             count(*)::int AS "count",
             (count(*) FILTER (WHERE "profit" > 0))::int AS "won",
             sum("staked")::bigint AS "staked",
             sum("profit")::bigint AS "profit",
             max("profit")::bigint AS "best",
             min("profit")::bigint AS "worst"
      FROM "placed"
      GROUP BY 1, 2`;
    return rows.map((row) => ({
      ...row,
      staked: Number(row.staked),
      profit: Number(row.profit),
      best: Number(row.best),
      worst: Number(row.worst),
    }));
  }
}
