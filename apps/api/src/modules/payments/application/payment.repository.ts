import type { Payment, PaymentOutcome } from '../domain/payment.js';

export type NewPayment = Pick<Payment, 'id' | 'userId' | 'direction' | 'amount'>;

export abstract class PaymentRepository {
  /** Returns false, changing nothing, if the ID was used before. */
  abstract create(payment: NewPayment): Promise<boolean>;
  abstract find(id: string): Promise<Payment | null>;
  /** Oldest first, so that every payment is reached by finishing the ones before it. */
  abstract findPending(userId: string, limit: number): Promise<Payment[]>;
  /** Ends a pending payment. Returns null if it is not pending, so only one caller ends it. */
  abstract finish(id: string, outcome: PaymentOutcome): Promise<Payment | null>;
}
