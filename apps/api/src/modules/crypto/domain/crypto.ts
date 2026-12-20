import type { CryptoAsset } from '@betaway/contracts';

/** PENDING and HELD can still change. CREDITED and FAILED are final. */
export type CryptoDepositStatus = 'PENDING' | 'HELD' | 'CREDITED' | 'FAILED';

export interface CryptoAddress {
  id: string;
  userId: string;
  provider: string;
  asset: CryptoAsset;
  address: string;
  deactivatedAt: Date | null;
}

export interface CryptoDeposit {
  id: string;
  userId: string;
  asset: CryptoAsset;
  /** Exactly as the provider reported it. */
  cryptoAmount: string;
  status: CryptoDepositStatus;
  /** In kobo, once credited. */
  credited: bigint | null;
  txHash: string | null;
  createdAt: Date;
}

/**
 * What a provider says about one deposit, after its adapter has made sure the provider said it.
 * A later report about the same deposit replaces an earlier one, until the deposit is final.
 */
export interface DepositReport {
  /** The provider's ID for the deposit. */
  ref: string;
  asset: CryptoAsset;
  /** The address it arrived at, which names the player. */
  address: string;
  status: CryptoDepositStatus;
  cryptoAmount: string;
  /** What to credit, in kobo. Required when the status is CREDITED, and ignored otherwise. */
  credit: bigint | null;
  txHash: string | null;
  /** When the provider made the report. An older report than the last one applied is ignored. */
  reportedAt: Date;
}
