import type { CryptoAsset } from '@betaway/contracts';

/** How each asset is shown to players. The network matters: coins sent on another are lost. */
export const ASSET_NAMES: Record<CryptoAsset, { coin: string; network: string }> = {
  USDT_TRON: { coin: 'USDT', network: 'Tron (TRC20)' },
  USDT_BSC: { coin: 'USDT', network: 'BNB Smart Chain (BEP20)' },
  USDC_SOLANA: { coin: 'USDC', network: 'Solana' },
};
