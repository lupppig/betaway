import { Inject, Injectable, Logger } from '@nestjs/common';
import type { CryptoAsset, CryptoAssetsResponse } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import type { CryptoDeposit, DepositReport } from '../domain/crypto.js';
import { CryptoError } from '../domain/crypto-error.js';
import { CryptoProvider, type ProviderEvent } from './crypto-provider.js';
import { CryptoRepository } from './crypto.repository.js';

const DEPOSIT_LIMIT = 20;

/** Crypto deposits: an address for each player, and a credit for each confirmed deposit. */
@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);

  constructor(
    /** Null when crypto deposits are off. */
    @Inject(CryptoProvider) private readonly provider: CryptoProvider | null,
    @Inject(CryptoRepository) private readonly crypto: CryptoRepository,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  /** The name in the webhook path, or null when crypto deposits are off. */
  get providerName(): string | null {
    return this.provider?.name ?? null;
  }

  async assets(): Promise<CryptoAssetsResponse> {
    if (!this.provider) return { enabled: false, simulated: false, assets: [] };
    const assets = await this.call(() => this.provider!.assets());
    return { enabled: true, simulated: this.provider.simulated, assets };
  }

  /** The player's address for an asset, made at the provider the first time. */
  async address(
    userId: string,
    asset: CryptoAsset,
  ): Promise<{ asset: CryptoAsset; address: string }> {
    const provider = this.required();
    const saved = await this.crypto.findAddress(provider.name, userId, asset);
    if (saved) {
      // The provider no longer credits it. Showing it would lose the player's coins.
      if (saved.deactivatedAt) throw new CryptoError('CRYPTO_PROVIDER_FAILED');
      return { asset, address: saved.address };
    }
    // Another system, so outside any transaction. Asking again returns the same address.
    const { address } = await this.call(() => provider.address(userId, asset));
    const kept = await this.crypto.saveAddress({ userId, provider: provider.name, asset, address });
    return { asset, address: kept.address };
  }

  deposits(userId: string): Promise<CryptoDeposit[]> {
    return this.crypto.deposits(userId, DEPOSIT_LIMIT);
  }

  /** A webhook from the provider. False when it is not genuine. */
  async webhook(
    headers: Record<string, string | string[] | undefined>,
    body: Buffer,
    now: Date,
  ): Promise<boolean> {
    const event = this.provider ? await this.provider.readWebhook(headers, body) : null;
    if (!event) return false;
    await this.handle(event, now);
    return true;
  }

  /** Makes a deposit arrive, when the provider is simulated. */
  async simulate(userId: string, asset: CryptoAsset, amountUsd: string, now: Date): Promise<void> {
    const provider = this.required();
    if (!provider.simulated) throw new CryptoError('CRYPTO_NOT_SIMULATED');
    const { address } = await this.address(userId, asset);
    const report = provider.simulateDeposit(asset, address, amountUsd, now);
    if (!report) throw new CryptoError('CRYPTO_NOT_SIMULATED');
    await this.apply(report);
  }

  private async handle(event: ProviderEvent, now: Date): Promise<void> {
    const provider = this.required();
    if (event.kind === 'deposit') await this.apply(event.report);
    if (event.kind === 'address-deactivated') {
      await this.crypto.deactivate(provider.name, event.asset, event.address, now);
      this.logger.warn(`${provider.name} deactivated a ${event.asset} deposit address`);
    }
  }

  /** Records a report, and credits the wallet once, when the deposit becomes CREDITED. */
  private async apply(report: DepositReport): Promise<void> {
    const provider = this.required();
    await this.work.transaction(async () => {
      const address = await this.crypto.findAddressAt(provider.name, report.asset, report.address);
      if (!address) {
        // Coins sent to an address Betaway never gave out. Only a person can sort that out.
        this.logger.error(
          `${provider.name} reported deposit ${report.ref} to an address Betaway does not know`,
        );
        return;
      }
      const credited = await this.crypto.apply(provider.name, address, report);
      if (credited) await this.wallet.deposit(credited.id, credited.userId, credited.credited!);
    });
  }

  private required(): CryptoProvider {
    if (!this.provider) throw new CryptoError('CRYPTO_OFF');
    return this.provider;
  }

  /** The provider's errors are its own; the player gets one plain message. */
  private async call<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      this.logger.error(
        `${this.provider?.name ?? 'crypto'}: ${error instanceof Error ? error.message : 'unknown'}`,
      );
      throw new CryptoError('CRYPTO_PROVIDER_FAILED');
    }
  }
}
