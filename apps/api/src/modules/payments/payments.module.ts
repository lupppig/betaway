import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { PaymentClock } from './application/payment-clock.js';
import { PaymentProvider } from './application/payment-provider.js';
import { PaymentRepository } from './application/payment.repository.js';
import { PaymentsService } from './application/payments.service.js';
import { MockPaymentProvider } from './infrastructure/mock-payment-provider.js';
import { PaystackPaymentProvider } from './infrastructure/paystack/paystack-payment-provider.js';
import { PrismaPaymentRepository } from './infrastructure/prisma-payment.repository.js';
import { MockPaymentsController } from './presentation/mock-payments.controller.js';
import { PaymentsController } from './presentation/payments.controller.js';
import { PaystackWebhookController } from './presentation/paystack-webhook.controller.js';

@Module({
  imports: [AccountsModule, WalletModule],
  controllers: [PaymentsController, MockPaymentsController, PaystackWebhookController],
  providers: [
    // Paystack test mode with a key, and simulated without. See "Payments" in docs/engineering.md.
    {
      provide: PaymentProvider,
      inject: [ENV],
      useFactory: ({ PAYSTACK_SECRET_KEY: key, WEB_ORIGIN }: Env) =>
        key ? new PaystackPaymentProvider(key, WEB_ORIGIN) : new MockPaymentProvider(),
    },
    PaymentClock,
    { provide: PaymentRepository, useClass: PrismaPaymentRepository },
    PaymentsService,
  ],
})
export class PaymentsModule {}
