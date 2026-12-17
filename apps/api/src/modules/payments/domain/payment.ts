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
  createdAt: Date;
}
