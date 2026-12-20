export type CryptoErrorCode = 'CRYPTO_OFF' | 'CRYPTO_NOT_SIMULATED' | 'CRYPTO_PROVIDER_FAILED';

export class CryptoError extends Error {
  constructor(readonly code: CryptoErrorCode) {
    super(code);
  }
}
