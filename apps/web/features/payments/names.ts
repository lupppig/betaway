import type { PaymentResponse } from '@betaway/contracts';

export const DIRECTION_NAMES: Record<PaymentResponse['direction'], string> = {
  DEPOSIT: 'Deposit',
  WITHDRAWAL: 'Withdrawal',
};
