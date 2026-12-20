import type { CryptoAsset } from '@betaway/contracts';
import type { CryptoAddress, CryptoDeposit, DepositReport } from '../domain/crypto.js';

export abstract class CryptoRepository {
  abstract findAddress(
    provider: string,
    userId: string,
    asset: CryptoAsset,
  ): Promise<CryptoAddress | null>;
  /** The address a deposit arrived at. */
  abstract findAddressAt(
    provider: string,
    asset: CryptoAsset,
    address: string,
  ): Promise<CryptoAddress | null>;
  /** Saves an address. When the player already has one for this asset, returns that one. */
  abstract saveAddress(
    address: Omit<CryptoAddress, 'id' | 'deactivatedAt'>,
  ): Promise<CryptoAddress>;
  abstract deactivate(
    provider: string,
    asset: CryptoAsset,
    address: string,
    at: Date,
  ): Promise<void>;
  /** A player's deposits, the newest first. */
  abstract deposits(userId: string, limit: number): Promise<CryptoDeposit[]>;
  /**
   * Applies a report to its deposit, creating it when it is new. Nothing changes when the
   * deposit is final or the report is older than the last one applied. Returns the deposit when
   * this report is the one that made it CREDITED, so it is credited exactly once.
   */
  abstract apply(
    provider: string,
    address: CryptoAddress,
    report: DepositReport,
  ): Promise<CryptoDeposit | null>;
}
