import type { LedgerTransaction, TransactionKind } from '../domain/ledger.js';

export interface WalletEntry {
  id: string;
  kind: TransactionKind;
  amount: bigint;
  createdAt: Date;
}

export abstract class LedgerRepository {
  /**
   * Saves a balanced transaction, and moves the balances with it. Returns false, changing
   * nothing, if its key was used before. Throws INSUFFICIENT_FUNDS if a player or a pot
   * would go below zero.
   */
  abstract post(transaction: LedgerTransaction): Promise<boolean>;
  /** A player's balance. Until the surrounding transaction ends, nobody can change it. */
  abstract lockBalance(userId: string): Promise<bigint>;
  /**
   * What a player can spend, and what they have in pots that have not been paid out. Both
   * are from the same moment.
   */
  abstract totals(userId: string): Promise<{ available: bigint; staked: bigint }>;
  /** Newest first. */
  abstract entries(
    userId: string,
    before: string | undefined,
    limit: number,
  ): Promise<WalletEntry[]>;
}
