import 'server-only';
import {
  walletEntriesQuerySchema,
  walletEntryPageSchema,
  walletSchema,
  type WalletEntryPageResponse,
  type WalletResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

/** Null when nobody is signed in. */
export async function getWallet(): Promise<WalletResponse | null> {
  const response = await fetchApi('/wallet');
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Loading the wallet failed with ${response.status}`);
  return walletSchema.parse(await response.json());
}

export async function getWalletEntries(before?: string): Promise<WalletEntryPageResponse> {
  const response = await fetchApi(`/wallet/entries${before ? `?before=${before}` : ''}`);
  if (!response.ok) throw new Error(`Loading wallet entries failed with ${response.status}`);
  return walletEntryPageSchema.parse(await response.json());
}

/** The page asked for in the address. An address that was typed wrongly gives the first page. */
export function readBefore(searchParams: Record<string, string | string[] | undefined>) {
  return walletEntriesQuerySchema.safeParse(searchParams).data?.before;
}
