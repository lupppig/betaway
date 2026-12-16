import { Inject, Injectable } from '@nestjs/common';
import { CURRENCY } from '@betaway/contracts';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { LedgerRepository, type WalletEntry } from '../application/ledger.repository.js';
import { assertBalanced, type AccountRef, type LedgerTransaction } from '../domain/ledger.js';
import { WalletError } from '../domain/wallet-error.js';

const currency = CURRENCY;
const nameOf = ({ kind, ownerId }: AccountRef) => `${kind} ${ownerId}`;

@Injectable()
export class PrismaLedgerRepository extends LedgerRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get db() {
    return this.database.client;
  }

  async post(transaction: LedgerTransaction): Promise<boolean> {
    assertBalanced(transaction);
    const { kind, key, matchId, postings } = transaction;
    // Cheap answer for the usual repeat. The unique key below decides when two arrive at once.
    if (await this.db.ledgerTransaction.findUnique({ where: { key }, select: { id: true } })) {
      return false;
    }
    return this.database.transaction(async (tx) => {
      const [created] = await tx.ledgerTransaction.createManyAndReturn({
        data: [{ kind, key, matchId }],
        skipDuplicates: true,
        select: { id: true },
      });
      if (!created) return false;

      await tx.ledgerAccount.createMany({
        data: postings.map(({ account }) => ({ ...account, currency })),
        skipDuplicates: true,
      });
      const ownerIds = postings.map(({ account }) => account.ownerId);
      // Always locked in the same order, so that two transactions cannot block each other.
      const rows = await tx.$queryRaw<
        { id: string; kind: AccountRef['kind']; ownerId: string; balance: bigint }[]
      >`
        SELECT "id", "kind"::text AS "kind", "ownerId", "balance" FROM "LedgerAccount"
        WHERE "ownerId" = ANY(${ownerIds}::uuid[]) AND "currency" = ${currency}::"Currency"
        ORDER BY "id" FOR UPDATE`;
      const accounts = new Map(rows.map((row) => [`${row.kind} ${row.ownerId}`, row]));

      const changes = postings.map(({ account, amount }) => {
        const row = accounts.get(nameOf(account));
        if (!row) throw new Error(`No ledger account for ${nameOf(account)}`);
        if (account.kind !== 'ISSUER' && row.balance + amount < 0n) {
          throw new WalletError('INSUFFICIENT_FUNDS');
        }
        return { accountId: row.id, amount };
      });
      await tx.ledgerEntry.createMany({
        data: changes.map((change) => ({ ...change, transactionId: created.id })),
      });
      await tx.$executeRaw`
        UPDATE "LedgerAccount" a SET "balance" = a."balance" + c."amount"
        FROM unnest(${changes.map(({ accountId }) => accountId)}::uuid[],
                    ${changes.map(({ amount }) => amount)}::bigint[]) AS c("id", "amount")
        WHERE a."id" = c."id"`;
      return true;
    });
  }

  async lockBalance(userId: string): Promise<bigint> {
    const [row] = await this.db.$queryRaw<{ balance: bigint }[]>`
      SELECT "balance" FROM "LedgerAccount"
      WHERE "kind" = 'PLAYER' AND "ownerId" = ${userId}::uuid
        AND "currency" = ${currency}::"Currency"
      FOR UPDATE`;
    return row?.balance ?? 0n;
  }

  async balance(userId: string): Promise<bigint> {
    const row = await this.db.ledgerAccount.findUnique({
      where: { kind_ownerId_currency: { kind: 'PLAYER', ownerId: userId, currency } },
      select: { balance: true },
    });
    return row?.balance ?? 0n;
  }

  async staked(userId: string): Promise<bigint> {
    // A pot is emptied when its match ends, so one with money in it belongs to an open match.
    const [row] = await this.db.$queryRaw<{ staked: bigint }[]>`
      SELECT coalesce(-sum(e."amount"), 0)::bigint AS "staked"
      FROM "LedgerAccount" pot
      JOIN "LedgerTransaction" t ON t."matchId" = pot."ownerId"
      JOIN "LedgerEntry" e ON e."transactionId" = t."id"
      JOIN "LedgerAccount" mine ON mine."id" = e."accountId"
      WHERE pot."kind" = 'POT' AND pot."balance" > 0 AND pot."currency" = ${currency}::"Currency"
        AND mine."kind" = 'PLAYER' AND mine."ownerId" = ${userId}::uuid`;
    return row?.staked ?? 0n;
  }

  async entries(userId: string, before: string | undefined, limit: number): Promise<WalletEntry[]> {
    const rows = await this.db.ledgerEntry.findMany({
      where: {
        account: { kind: 'PLAYER', ownerId: userId, currency },
        ...(before && { id: { lt: before } }),
      },
      orderBy: { id: 'desc' },
      take: limit,
      select: {
        id: true,
        amount: true,
        transaction: { select: { kind: true, createdAt: true } },
      },
    });
    return rows.map(({ id, amount, transaction }) => ({ id, amount, ...transaction }));
  }
}
