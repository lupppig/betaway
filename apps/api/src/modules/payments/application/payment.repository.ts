import type { Payment, PaymentDirection, PaymentOutcome } from '../domain/payment.js';

export type NewPayment = Pick<Payment, 'id' | 'userId' | 'direction' | 'amount'>;

export abstract class PaymentRepository {
  /** Returns false, changing nothing, if the ID was used before. */
  abstract create(payment: NewPayment): Promise<boolean>;
  abstract find(id: string): Promise<Payment | null>;
  /** Oldest first, so that every payment is reached by finishing the ones before it. */
  abstract findPending(userId: string, limit: number): Promise<Payment[]>;
  /**
   * Pending payments in one direction, created before `before`, the least recently checked
   * first, so that repeated calls reach each of them in turn.
   */
  abstract findToCheck(
    direction: PaymentDirection,
    before: Date,
    limit: number,
  ): Promise<Payment[]>;
  /** Records when the payment company was last asked about these payments. */
  abstract markChecked(ids: string[], at: Date): Promise<void>;
  /** Keeps the first checkout address only, so every retry reopens the same checkout. */
  abstract saveCheckoutUrl(id: string, checkoutUrl: string): Promise<void>;
  /** Ends a pending payment. Returns null if it is not pending, so only one caller ends it. */
  abstract finish(id: string, outcome: PaymentOutcome): Promise<Payment | null>;
}
