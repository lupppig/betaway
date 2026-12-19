import { Inject, Injectable, Logger } from '@nestjs/common';
import type { CreatePaymentInput } from '@betaway/contracts';
import { UnitOfWork } from '../../../infrastructure/database/unit-of-work.js';
import { WalletService } from '../../wallet/application/wallet.service.js';
import { PaymentError } from '../domain/payment-error.js';
import type { Payment, PaymentOutcome } from '../domain/payment.js';
import { PaymentProvider } from './payment-provider.js';
import { PaymentRepository } from './payment.repository.js';

const PENDING_LIMIT = 20;
/** How many payments one round of checks asks the payment company about. */
const CHECK_BATCH = 20;
/** Long enough for a player to be at the checkout, so checks do not race them there. */
const CHECK_AFTER_MS = 60_000;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @Inject(PaymentRepository) private readonly payments: PaymentRepository,
    @Inject(PaymentProvider) private readonly provider: PaymentProvider,
    @Inject(WalletService) private readonly wallet: WalletService,
    @Inject(UnitOfWork) private readonly work: UnitOfWork,
  ) {}

  /** Starts a payment. A withdrawal leaves the wallet now, so it cannot also be staked. */
  async start(
    userId: string,
    email: string,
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
    if (payment.checkoutUrl) return { payment, checkoutUrl: payment.checkoutUrl };
    // After the transaction, because the provider is another system. If this fails, the
    // payment stays pending and sending the same request again continues it.
    let checkoutUrl: string;
    try {
      ({ checkoutUrl } = await this.provider.start(payment, email));
    } catch (error) {
      // A retry sent at the same moment may have opened the checkout first. The company then
      // refuses the reference, and the checkout it opened is the one to use.
      const saved = (await this.payments.find(id))?.checkoutUrl;
      if (!saved) throw error;
      return { payment: { ...payment, checkoutUrl: saved }, checkoutUrl: saved };
    }
    await this.payments.saveCheckoutUrl(id, checkoutUrl);
    const kept = (await this.payments.find(id))?.checkoutUrl ?? checkoutUrl;
    return { payment: { ...payment, checkoutUrl: kept }, checkoutUrl: kept };
  }

  /** A player's payment, after asking the payment company for news if it is still pending. */
  async get(id: string, userId: string, now: Date): Promise<Payment> {
    const payment = await this.payments.find(id);
    if (payment?.userId !== userId) throw new PaymentError('PAYMENT_NOT_FOUND');
    if (payment.status !== 'PENDING' || this.provider.simulates(payment)) return payment;
    try {
      return await this.check(payment, now);
    } catch (error) {
      // The player still sees the payment, as pending. The background checks try again.
      this.logError(payment, error);
      return payment;
    }
  }

  /** True when the player may choose how this payment ends, because no company handles it. */
  simulates(payment: Payment): boolean {
    return this.provider.simulates(payment);
  }

  /** A genuine webhook arrived about this payment. Its contents are not trusted: Betaway asks. */
  async notified(id: string, now: Date): Promise<void> {
    const payment = await this.payments.find(id);
    if (!payment || this.provider.simulates(payment)) return;
    if (payment.status === 'PENDING') {
      await this.check(payment, now);
      return;
    }
    // A checkout can still be paid after Betaway gave up on it. The money is then with the
    // company but not in the wallet, and only a person can decide what to do with it.
    if (payment.status === 'FAILED' && (await this.provider.check(payment, now)) === 'SUCCEEDED') {
      this.logger.error(`Payment ${id} was paid after it failed. Credit or refund it by hand.`);
    }
  }

  /**
   * Asks the payment company about pending deposits whose webhook may have been lost, a batch
   * at a time. Withdrawals are simulated, so only the player ends them.
   */
  async checkPending(now: Date): Promise<void> {
    const due = await this.payments.findToCheck(
      'DEPOSIT',
      new Date(now.getTime() - CHECK_AFTER_MS),
      CHECK_BATCH,
    );
    const asked = due.filter((payment) => !this.provider.simulates(payment));
    await this.payments.markChecked(
      asked.map(({ id }) => id),
      now,
    );
    // One request to the company per payment, and each settles in its own transaction,
    // because each moves a different player's money.
    for (const payment of asked) {
      try {
        await this.check(payment, now);
      } catch (error) {
        this.logError(payment, error);
      }
    }
  }

  private logError({ id }: Payment, error: unknown): void {
    this.logger.error(
      `Checking payment ${id}: ${error instanceof Error ? error.message : 'unknown'}`,
    );
  }

  private async check(payment: Payment, now: Date): Promise<Payment> {
    const outcome = await this.provider.check(payment, now);
    return outcome ? this.settle(payment.id, outcome) : payment;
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
