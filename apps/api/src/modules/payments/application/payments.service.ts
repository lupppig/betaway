import { Inject, Injectable } from '@nestjs/common';
import type { CreatePaymentInput } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import { PaymentError } from '../domain/payment-error.js';
import type { Payment, PaymentOutcome } from '../domain/payment.js';
import { PaymentProvider } from './payment-provider.js';
import { PaymentRepository } from './payment.repository.js';

const PENDING_LIMIT = 20;

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PaymentRepository) private readonly payments: PaymentRepository,
    @Inject(PaymentProvider) private readonly provider: PaymentProvider,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  /** Starts a payment. A withdrawal leaves the wallet now, so it cannot also be staked. */
  async start(
    userId: string,
    { id, direction, amount }: CreatePaymentInput,
  ): Promise<{ payment: Payment; checkoutUrl: string }> {
    const terms = { id, userId, direction, amount: BigInt(amount) };
    await this.work.transaction(async () => {
      if (!(await this.payments.create(terms))) return;
      if (direction === 'WITHDRAWAL') await this.wallet.withdraw(id, userId, terms.amount);
    });

    const payment = await this.payments.find(id);
    if (
      payment?.userId !== userId ||
      payment.direction !== direction ||
      payment.amount !== terms.amount
    ) {
      throw new PaymentError('PAYMENT_ID_USED');
    }
    // After the transaction, because the provider is another system. If this fails, the
    // payment stays pending and sending the same request again continues it.
    return { payment, ...(await this.provider.start(payment)) };
  }

  async get(id: string, userId: string): Promise<Payment> {
    const payment = await this.payments.find(id);
    if (payment?.userId !== userId) throw new PaymentError('PAYMENT_NOT_FOUND');
    return payment;
  }

  pending(userId: string): Promise<Payment[]> {
    return this.payments.findPending(userId, PENDING_LIMIT);
  }

  /** Records the provider's result. The first result counts, and repeats change nothing. */
  async settle(id: string, outcome: PaymentOutcome): Promise<Payment> {
    return this.work.transaction(async () => {
      const finished = await this.payments.finish(id, outcome);
      if (!finished) {
        const existing = await this.payments.find(id);
        if (!existing) throw new PaymentError('PAYMENT_NOT_FOUND');
        return existing;
      }
      const { userId, direction, amount } = finished;
      if (direction === 'DEPOSIT' && outcome === 'SUCCEEDED') {
        await this.wallet.deposit(id, userId, amount);
      }
      if (direction === 'WITHDRAWAL' && outcome === 'FAILED') {
        await this.wallet.returnWithdrawal(id, userId, amount);
      }
      return finished;
    });
  }
}
