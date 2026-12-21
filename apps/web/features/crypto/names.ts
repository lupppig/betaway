import type { CryptoDepositResponse } from '@betaway/contracts';

export const STATUS_NAMES: Record<CryptoDepositResponse['status'], string> = {
  PENDING: 'Confirming on the network',
  CREDITED: 'Credited',
  HELD: 'Held for review',
  FAILED: 'Not credited',
};
