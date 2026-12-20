import { createHash, randomUUID } from 'node:crypto';
import { CRYPTO_ASSETS, type CryptoAsset, type CryptoAssetInfo } from '@betaway/contracts';
import { CryptoProvider, type ProviderEvent } from '../application/crypto-provider.js';
import { ASSET_NAMES } from '../domain/assets.js';
import type { DepositReport } from '../domain/crypto.js';
import { multiply } from '../domain/decimal.js';

/**
 * Sample naira per US dollar for simulated deposits. Not a market rate: a real provider reports
 * the rate it used with each deposit.
 */
const SAMPLE_NAIRA_PER_DOLLAR = '1500';

/**
 * No company and no network: addresses are made up and cannot receive coins, and a player makes
 * a deposit arrive from the wallet page. For development and tests, and always labelled.
 */
export class SimulatedCryptoProvider extends CryptoProvider {
  readonly name = 'simulated';
  readonly simulated = true;

  assets(): Promise<CryptoAssetInfo[]> {
    return Promise.resolve(
      CRYPTO_ASSETS.map((asset) => ({ asset, ...ASSET_NAMES[asset], minimumUsd: '5' })),
    );
  }

  address(userId: string, asset: CryptoAsset): Promise<{ address: string }> {
    // The same player and asset always give the same address, as a real provider's would.
    const hash = createHash('sha256').update(`${userId}:${asset}`).digest('hex').slice(0, 24);
    return Promise.resolve({ address: `SIMULATED-${asset}-${hash}` });
  }

  readWebhook(): Promise<ProviderEvent | null> {
    // Nothing outside Betaway can report a simulated deposit.
    return Promise.resolve(null);
  }

  simulateDeposit(
    asset: CryptoAsset,
    address: string,
    amountUsd: string,
    now: Date,
  ): DepositReport {
    return {
      ref: randomUUID(),
      asset,
      address,
      status: 'CREDITED',
      // A dollar stablecoin, so one coin for each dollar.
      cryptoAmount: amountUsd,
      credit: multiply(amountUsd, SAMPLE_NAIRA_PER_DOLLAR, 2),
      txHash: null,
      reportedAt: now,
    };
  }
}
