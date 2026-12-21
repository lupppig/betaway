import { z } from 'zod';
import { amountSchema } from './wallet.js';

/**
 * The coins and networks a player can deposit, named by Betaway. Each crypto provider maps them
 * to its own names, so that another provider can be added without changing these.
 */
export const CRYPTO_ASSETS = ['USDT_TRON', 'USDT_BSC', 'USDC_SOLANA'] as const;
export const cryptoAssetSchema = z.enum(CRYPTO_ASSETS);

export const cryptoAssetInfoSchema = z.object({
  asset: cryptoAssetSchema,
  /** The coin, such as USDT. */
  coin: z.string(),
  /** The network the coin must be sent on, such as Tron (TRC20). */
  network: z.string(),
  /** The smallest deposit that is credited, in US dollars, as a decimal string such as "10". */
  minimumUsd: z.string(),
});
export const cryptoAssetsSchema = z.object({
  /** False when no crypto provider is set up, so crypto deposits are off. */
  enabled: z.boolean(),
  /**
   * True when the provider only pretends to receive coins, so a player can make a deposit arrive.
   * Never true for a real provider.
   */
  simulated: z.boolean(),
  assets: z.array(cryptoAssetInfoSchema),
});

export const cryptoAddressInputSchema = z.object({ asset: cryptoAssetSchema });
export const cryptoAddressSchema = z.object({
  asset: cryptoAssetSchema,
  /** Where the player sends coins. It is theirs, and stays the same. */
  address: z.string(),
});

export const cryptoDepositSchema = z.object({
  id: z.uuid(),
  asset: cryptoAssetSchema,
  /** The coins received, as a decimal string, so that no amount loses precision. */
  cryptoAmount: z.string(),
  /**
   * PENDING: seen on the network, waiting for confirmations. CREDITED: in the wallet. HELD: below
   * the minimum or under the provider's review, and not credited. FAILED: never credited.
   */
  status: z.enum(['PENDING', 'CREDITED', 'HELD', 'FAILED']),
  /** In kobo, once credited. */
  credited: amountSchema.nullable(),
  txHash: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export const cryptoDepositsSchema = z.array(cryptoDepositSchema);

/** Plays the part of the network, when the provider is simulated. In US dollars, whole cents. */
export const simulateCryptoDepositSchema = z.object({
  asset: cryptoAssetSchema,
  amountUsd: z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, 'Enter dollars, such as 25 or 25.50'),
});

export type CryptoAsset = z.infer<typeof cryptoAssetSchema>;
export type CryptoAssetInfo = z.infer<typeof cryptoAssetInfoSchema>;
export type CryptoAssetsResponse = z.infer<typeof cryptoAssetsSchema>;
export type CryptoAddressInput = z.infer<typeof cryptoAddressInputSchema>;
export type CryptoAddressResponse = z.infer<typeof cryptoAddressSchema>;
export type CryptoDepositResponse = z.infer<typeof cryptoDepositSchema>;
export type SimulateCryptoDepositInput = z.infer<typeof simulateCryptoDepositSchema>;
