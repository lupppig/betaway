import { Injectable } from '@nestjs/common';
import { PaymentProvider } from '../application/payment-provider.js';
import type { Payment } from '../domain/payment.js';

/**
 * A simulated payment company. It contacts nobody and moves only test money. Its checkout is
 * a page of the web app, where the player chooses the result.
 */
@Injectable()
export class MockPaymentProvider extends PaymentProvider {
  start({ id }: Payment): Promise<{ checkoutUrl: string }> {
    return Promise.resolve({ checkoutUrl: `/wallet/payments/${id}` });
  }
}
