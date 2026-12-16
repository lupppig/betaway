import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  CURRENCY,
  TEST_MONEY_GRANT,
  TOP_UP_BELOW,
  WALLET_PAGE_SIZE,
  type WalletEntryPageResponse,
  type WalletResponse,
} from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { issuer, player, pot, type Posting } from '../domain/ledger.js';
import { WalletError } from '../domain/wallet-error.js';
import { LedgerRepository } from './ledger.repository.js';

export interface Payment {
  userId: string;
  amount: bigint;
}

/** Only test money exists. Real money needs the checks in section 21 of skills.md first. */
@Injectable()
export class WalletService {
  constructor(
    @Inject(LedgerRepository) private readonly ledger: LedgerRepository,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  async get(userId: string): Promise<WalletResponse> {
    await this.openWallets([userId]);
    const [available, staked] = await Promise.all([
      this.ledger.balance(userId),
      this.ledger.staked(userId),
    ]);
    return { currency: CURRENCY, available: toNumber(available), staked: toNumber(staked) };
  }

  async entries(userId: string, before?: string): Promise<WalletEntryPageResponse> {
    await this.openWallets([userId]);
    // One more than a page, to learn whether another page follows.
    const found = await this.ledger.entries(userId, before, WALLET_PAGE_SIZE + 1);
    const page = found.slice(0, WALLET_PAGE_SIZE);
    return {
      entries: page.map(({ id, kind, amount, createdAt }) => ({
        id,
        kind,
        amount: toNumber(amount),
        createdAt: createdAt.toISOString(),
      })),
      next: found.length > page.length ? (page.at(-1)?.id ?? null) : null,
    };
  }

  /** Gives more test money to a player who has almost none. */
  async topUp(userId: string): Promise<WalletResponse> {
    await this.openWallets([userId]);
    await this.work.transaction(async () => {
      // Locked, so that two simultaneous requests cannot both see the low balance.
      if ((await this.ledger.lockBalance(userId)) >= BigInt(TOP_UP_BELOW)) {
        throw new WalletError('TOP_UP_NOT_NEEDED');
      }
      await this.grant(userId, `top-up:${randomUUID()}`);
    });
    return this.get(userId);
  }

  /**
   * Moves stakes from players into a match's pot. `key` names the event, and using it again
   * changes nothing. Run it in the transaction that changes the match.
   */
  async holdStakes(matchId: string, key: string, stakes: Payment[]): Promise<void> {
    await this.openWallets(stakes.map(({ userId }) => userId));
    await this.ledger.post({
      kind: 'STAKE',
      key,
      matchId,
      postings: potPostings(matchId, stakes, 1n),
    });
  }

  /** Moves money from a match's pot back to players. See `holdStakes` about `key`. */
  async payOut(
    matchId: string,
    key: string,
    kind: 'RETURN' | 'PRIZE',
    payments: Payment[],
  ): Promise<void> {
    await this.ledger.post({ kind, key, matchId, postings: potPostings(matchId, payments, -1n) });
  }

  /** Gives each player their starting money the first time it is needed. */
  private async openWallets(userIds: string[]): Promise<void> {
    for (const userId of userIds) await this.grant(userId, `welcome:${userId}`);
  }

  private async grant(userId: string, key: string): Promise<void> {
    const amount = BigInt(TEST_MONEY_GRANT);
    await this.ledger.post({
      kind: 'GRANT',
      key,
      matchId: null,
      postings: [
        { account: issuer, amount: -amount },
        { account: player(userId), amount },
      ],
    });
  }
}

/** `direction` is 1 to fill the pot from the players, and -1 to pay it out to them. */
function potPostings(matchId: string, payments: Payment[], direction: 1n | -1n): Posting[] {
  const total = payments.reduce((sum, { amount }) => sum + amount, 0n);
  return [
    { account: pot(matchId), amount: direction * total },
    ...payments.map(({ userId, amount }) => ({
      account: player(userId),
      amount: -direction * amount,
    })),
  ];
}

/** Contracts carry integers, so an amount too large for one must fail instead of rounding. */
function toNumber(amount: bigint): number {
  const value = Number(amount);
  if (!Number.isSafeInteger(value)) throw new Error('Amount is too large to send');
  return value;
}
