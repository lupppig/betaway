import type { Payment, PaymentOutcome } from '../domain/payment.js';

/** A genuine webhook, and the payment it is about, if any. */
export interface Webhook {
  paymentId: string | null;
}

/**
 * The payment company. It moves money outside Betaway, and reports the result later, through
 * `PaymentsService.settle`.
 */
export abstract class PaymentProvider {
  /**
   * Asks for a payment, and returns the address where the player completes it. Called again
   * after a retry that found no address saved, so it must use `payment.id` as its reference.
   * `email` is the player's, which the company asks for.
   */
  abstract start(payment: Payment, email: string): Promise<{ checkoutUrl: string }>;

  /**
   * True when nobody outside Betaway handles this payment, so the player chooses its result.
   * Never true for a payment that a real company handles.
   */
  abstract simulates(payment: Payment): boolean;

  /** Asks the company how a payment ended. Null while it has not ended. */
  abstract check(payment: Payment, now: Date): Promise<PaymentOutcome | null>;

  /** Reads a webhook from the company. Null when it is not genuine. */
  abstract readWebhook(body: Buffer, signature: string | undefined): Webhook | null;
}
