import 'server-only';
import {
  cryptoAssetsSchema,
  cryptoDepositsSchema,
  type CryptoAssetsResponse,
  type CryptoDepositResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** The coins taken, or `enabled: false` when crypto deposits are off or not working. */
export async function getCryptoAssets(): Promise<CryptoAssetsResponse> {
  const response = await fetchApi('/crypto/assets');
  // The wallet still works without crypto, so a provider that is down hides it.
  if (!response.ok) return { enabled: false, simulated: false, assets: [] };
  return cryptoAssetsSchema.parse(await response.json());
}

/** The player's crypto deposits, the newest first. */
export async function getCryptoDeposits(): Promise<CryptoDepositResponse[]> {
  const response = await fetchApi('/crypto/deposits');
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`Loading crypto deposits failed with ${response.status}`);
  return cryptoDepositsSchema.parse(await response.json());
}
