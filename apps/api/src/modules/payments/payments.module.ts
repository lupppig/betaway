import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { PaymentProvider } from './application/payment-provider.js';
import { PaymentRepository } from './application/payment.repository.js';
import { PaymentsService } from './application/payments.service.js';
import { MockPaymentProvider } from './infrastructure/mock-payment-provider.js';
import { PrismaPaymentRepository } from './infrastructure/prisma-payment.repository.js';
import { MockPaymentsController } from './presentation/mock-payments.controller.js';
import { PaymentsController } from './presentation/payments.controller.js';

@Module({
  imports: [AccountsModule, WalletModule],
  controllers: [PaymentsController, MockPaymentsController],
  providers: [
    // Simulated until a payment company is chosen. See "Payments" in docs/engineering.md.
    { provide: PaymentProvider, useClass: MockPaymentProvider },
    { provide: PaymentRepository, useClass: PrismaPaymentRepository },
    PaymentsService,
  ],
})
export class PaymentsModule {}
