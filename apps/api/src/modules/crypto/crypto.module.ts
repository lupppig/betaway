import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { CryptoProvider } from './application/crypto-provider.js';
import { CryptoRepository } from './application/crypto.repository.js';
import { CryptoService } from './application/crypto.service.js';
import { BreetCryptoProvider } from './infrastructure/breet/breet-crypto-provider.js';
import { PrismaCryptoRepository } from './infrastructure/prisma-crypto.repository.js';
import { SimulatedCryptoProvider } from './infrastructure/simulated-crypto-provider.js';
import { CryptoController } from './presentation/crypto.controller.js';
import { CryptoWebhookController } from './presentation/crypto-webhook.controller.js';

/**
 * The one place that picks the crypto provider, from CRYPTO_PROVIDER. Adding a provider means
 * an adapter in `infrastructure/` and a case here. See "Crypto deposits" in docs/engineering.md.
 */
function providerFor(env: Env): CryptoProvider | null {
  switch (env.CRYPTO_PROVIDER) {
    case 'off':
      return null;
    case 'simulated':
      return new SimulatedCryptoProvider();
    case 'breet':
      return new BreetCryptoProvider({
        // env.ts requires all three when the provider is breet.
        appId: env.BREET_APP_ID!,
        appSecret: env.BREET_APP_SECRET!,
        webhookSecret: env.BREET_WEBHOOK_SECRET!,
      });
  }
}

@Module({
  imports: [AccountsModule, WalletModule],
  controllers: [CryptoController, CryptoWebhookController],
  providers: [
    { provide: CryptoProvider, inject: [ENV], useFactory: providerFor },
    { provide: CryptoRepository, useClass: PrismaCryptoRepository },
    CryptoService,
  ],
})
export class CryptoModule {}
