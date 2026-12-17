export type WalletErrorCode = 'INSUFFICIENT_FUNDS';

export class WalletError extends Error {
  constructor(readonly code: WalletErrorCode) {
    super(code);
  }
}
