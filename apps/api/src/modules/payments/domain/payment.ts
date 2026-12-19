export type PaymentDirection = 'DEPOSIT' | 'WITHDRAWAL';
export type PaymentOutcome = 'SUCCEEDED' | 'FAILED';

export interface Payment {
  id: string;
  userId: string;
  direction: PaymentDirection;
  /** In minor units. */
  amount: bigint;
  /** A payment leaves PENDING once, and never changes again. */
  status: 'PENDING' | PaymentOutcome;
  /** The payment company's page for this payment, once it has one. */
  checkoutUrl: string | null;
  createdAt: Date;
}
