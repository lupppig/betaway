export type WalletErrorCode = 'INSUFFICIENT_FUNDS' | 'TOP_UP_NOT_NEEDED';

export class WalletError extends Error {
  constructor(readonly code: WalletErrorCode) {
    super(code);
  }
}
