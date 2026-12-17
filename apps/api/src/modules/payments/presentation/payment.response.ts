import type { PaymentResponse } from '@betaway/contracts';
import type { Payment } from '../domain/payment.js';

export const toPaymentResponse = (payment: Payment): PaymentResponse => ({
  id: payment.id,
  direction: payment.direction,
  // The contract limits an amount to far less than a number can hold exactly.
  amount: Number(payment.amount),
  status: payment.status,
  createdAt: payment.createdAt.toISOString(),
});
