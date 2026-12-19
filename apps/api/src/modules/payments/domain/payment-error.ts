export type PaymentErrorCode = 'PAYMENT_NOT_FOUND' | 'PAYMENT_ID_USED' | 'PAYMENT_NOT_SIMULATED';

export class PaymentError extends Error {
  constructor(readonly code: PaymentErrorCode) {
    super(code);
  }
}
