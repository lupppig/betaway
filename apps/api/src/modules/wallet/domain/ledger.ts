export type AccountRef =
  | { kind: 'PLAYER'; ownerId: string }
  | { kind: 'POT'; ownerId: string }
  | { kind: 'ISSUER'; ownerId: typeof ISSUER_ID }
  | { kind: 'PROVIDER'; ownerId: typeof PROVIDER_ID };

export type TransactionKind =
  | 'GRANT'
  | 'STAKE'
  | 'RETURN'
  | 'PRIZE'
  | 'WINNINGS'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'WITHDRAWAL_RETURN';

export interface Posting {
  account: AccountRef;
  /** In minor units. Negative when money leaves the account. */
  amount: bigint;
}

/** A balanced movement of money. */
export interface LedgerTransaction {
  kind: TransactionKind;
  /** Names the event behind it. A second transaction with the same key changes nothing. */
  key: string;
  /** The match or market whose pot it uses, if any. */
  potId: string | null;
  postings: Posting[];
}

/** Neither belongs to a user or a match, so each has a fixed ID. */
export const ISSUER_ID = '00000000-0000-0000-0000-000000000000';
export const PROVIDER_ID = '00000000-0000-0000-0000-000000000001';

export const player = (userId: string): AccountRef => ({ kind: 'PLAYER', ownerId: userId });
export const pot = (potId: string): AccountRef => ({ kind: 'POT', ownerId: potId });
export const issuer: AccountRef = { kind: 'ISSUER', ownerId: ISSUER_ID };
export const provider: AccountRef = { kind: 'PROVIDER', ownerId: PROVIDER_ID };

/** Money enters and leaves Betaway through these, so only they can go below zero. */
export const isOutside = ({ kind }: AccountRef) => kind === 'ISSUER' || kind === 'PROVIDER';

/** Throws if money would appear or disappear. That is a bug, never a user's mistake. */
export function assertBalanced({ key, postings }: LedgerTransaction): void {
  const sum = postings.reduce((total, { amount }) => total + amount, 0n);
  if (sum !== 0n) throw new Error(`Ledger transaction ${key} is unbalanced by ${sum}`);
  const accounts = new Set(postings.map(({ account }) => `${account.kind} ${account.ownerId}`));
  if (accounts.size !== postings.length) {
    throw new Error(`Ledger transaction ${key} uses an account twice`);
  }
}
