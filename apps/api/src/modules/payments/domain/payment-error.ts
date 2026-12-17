export type PaymentErrorCode = 'PAYMENT_NOT_FOUND' | 'PAYMENT_ID_USED';

export class PaymentError extends Error {
  constructor(readonly code: PaymentErrorCode) {
    super(code);
  }
}
