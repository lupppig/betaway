import type { CryptoAsset, CryptoAssetInfo } from '@betaway/contracts';
import type { DepositReport } from '../domain/crypto.js';

/** What a webhook says, once the adapter has made sure the provider sent it. */
export type ProviderEvent =
  | { kind: 'deposit'; report: DepositReport }
  /** The provider stopped crediting this address. */
  | { kind: 'address-deactivated'; asset: CryptoAsset; address: string }
  /** Genuine, but nothing Betaway acts on. */
  | { kind: 'ignored' };

/**
 * A company that gives players crypto deposit addresses and reports what arrives. To add one,
 * write an adapter in `infrastructure/` and choose it in `crypto.module.ts`: nothing else changes.
 * Adapters turn the company's names, amounts and statuses into Betaway's, and must never
 * report a deposit the company did not report.
 */
export abstract class CryptoProvider {
  /** Stored with every address and deposit, such as `breet`. Never change it once used. */
  abstract readonly name: string;
  /** True only when no company is involved, so players may make deposits arrive. */
  abstract readonly simulated: boolean;

  /** The coins and networks this provider takes, of those Betaway offers. */
  abstract assets(): Promise<CryptoAssetInfo[]>;

  /**
   * The player's deposit address for an asset, created at the provider when it has none. Called
   * again when an earlier answer was lost, so it must return the same address, not a second one.
   */
  abstract address(userId: string, asset: CryptoAsset): Promise<{ address: string }>;

  /** Reads a webhook. Null when it is not genuine. */
  abstract readWebhook(
    headers: Record<string, string | string[] | undefined>,
    body: Buffer,
  ): Promise<ProviderEvent | null>;

  /**
   * Stands in for the network: a deposit of `amountUsd` dollars to this address, credited at
   * once. Null unless the provider is simulated.
   */
  abstract simulateDeposit(
    asset: CryptoAsset,
    address: string,
    amountUsd: string,
    now: Date,
  ): DepositReport | null;
}
