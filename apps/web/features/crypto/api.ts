import {
  cryptoAddressSchema,
  type CryptoAddressInput,
  type CryptoAddressResponse,
  type SimulateCryptoDepositInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

/** The player's own address for a coin. Asking again returns the same one. */
export const getAddress = (body: CryptoAddressInput): Promise<CryptoAddressResponse> =>
  apiRequest('/crypto/addresses', { method: 'POST', body, schema: cryptoAddressSchema });

/** Plays the part of the network, when deposits are simulated. */
export const simulateDeposit = (body: SimulateCryptoDepositInput): Promise<void> =>
  apiRequest('/crypto/deposits/simulation', { method: 'POST', body });
