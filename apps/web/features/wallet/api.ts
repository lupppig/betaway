import { walletSchema, type WalletResponse } from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const loadWallet = (): Promise<WalletResponse> =>
  apiRequest('/wallet', { method: 'GET', schema: walletSchema });

export const topUp = (): Promise<WalletResponse> =>
  apiRequest('/wallet/top-ups', { method: 'POST', schema: walletSchema });
