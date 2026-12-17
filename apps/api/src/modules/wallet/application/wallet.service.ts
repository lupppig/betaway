import { Inject, Injectable } from '@nestjs/common';
import {
  CURRENCY,
  TEST_MONEY_GRANT,
  WALLET_PAGE_SIZE,
  type WalletEntryPageResponse,
  type WalletResponse,
} from '@betaway/contracts';
import {
  issuer,
  player,
  pot,
  provider,
  type Posting,
  type TransactionKind,
} from '../domain/ledger.js';
import { LedgerRepository } from './ledger.repository.js';

export interface Payment {
  userId: string;
  amount: bigint;
}

/** Only test money exists. Real money needs the checks in section 21 of skills.md first. */
@Injectable()
export class WalletService {
  constructor(@Inject(LedgerRepository) private readonly ledger: LedgerRepository) {}

  async get(userId: string): Promise<WalletResponse> {
    await this.openWallets([userId]);
    const { available, staked } = await this.ledger.totals(userId);
    return { currency: CURRENCY, available: toNumber(available), staked: toNumber(staked) };
  }

  /** Makes sure that a player has their starting money. */
  async open(userId: string): Promise<void> {
    await this.openWallets([userId]);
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

  /**
   * Moves stakes from players into the pot of a match or a market. `key` names the event, and using it again
   * changes nothing. Run it in the transaction that changes the match or market.
   */
  async holdStakes(potId: string, key: string, stakes: Payment[]): Promise<void> {
    await this.openWallets(stakes.map(({ userId }) => userId));
    await this.ledger.post({
      kind: 'STAKE',
      key,
      potId,
      postings: potPostings(potId, stakes, 1n),
    });
  }

  /** Moves money from a pot back to players. See `holdStakes` about `key`. */
  async payOut(
    potId: string,
    key: string,
    kind: 'RETURN' | 'PRIZE' | 'WINNINGS',
    payments: Payment[],
  ): Promise<void> {
    await this.ledger.post({ kind, key, potId, postings: potPostings(potId, payments, -1n) });
  }

  /** Adds money that the payment company received. Run it in the transaction that ends the payment. */
  async deposit(paymentId: string, userId: string, amount: bigint): Promise<void> {
    await this.openWallets([userId]);
    await this.movePayment('DEPOSIT', paymentId, userId, amount);
  }

  /** Takes out money before the payment company sends it, so that it cannot be spent twice. */
  async withdraw(paymentId: string, userId: string, amount: bigint): Promise<void> {
    await this.openWallets([userId]);
    await this.movePayment('WITHDRAWAL', paymentId, userId, -amount);
  }

  /** Gives back a withdrawal that the payment company could not send. */
  async returnWithdrawal(paymentId: string, userId: string, amount: bigint): Promise<void> {
    await this.movePayment('WITHDRAWAL_RETURN', paymentId, userId, amount);
  }

  private async movePayment(
    kind: TransactionKind,
    paymentId: string,
    userId: string,
    amount: bigint,
  ): Promise<void> {
    await this.ledger.post({
      kind,
      key: `payment:${paymentId}:${kind}`,
      potId: null,
      postings: [
        { account: provider, amount: -amount },
        { account: player(userId), amount },
      ],
    });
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
      potId: null,
      postings: [
        { account: issuer, amount: -amount },
        { account: player(userId), amount },
      ],
    });
  }
}

/** `direction` is 1 to fill the pot from the players, and -1 to pay it out to them. */
function potPostings(potId: string, payments: Payment[], direction: 1n | -1n): Posting[] {
  const total = payments.reduce((sum, { amount }) => sum + amount, 0n);
  return [
    { account: pot(potId), amount: direction * total },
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
