import type { Payment } from '../domain/payment.js';

/**
 * The payment company. It moves money outside Betaway, and reports the result later, through
 * `PaymentsService.settle`.
 */
export abstract class PaymentProvider {
  /**
   * Asks for a payment, and returns the address where the player completes it. Called again
   * with the same payment after a retry, so it must use `payment.id` as its reference.
   */
  abstract start(payment: Payment): Promise<{ checkoutUrl: string }>;
}
