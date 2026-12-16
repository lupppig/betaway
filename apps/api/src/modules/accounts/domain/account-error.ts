export type AccountErrorCode =
  'INVALID_CREDENTIALS' | 'EMAIL_NOT_VERIFIED' | 'USERNAME_TAKEN' | 'INVALID_OR_EXPIRED_LINK';

export class AccountError extends Error {
  constructor(readonly code: AccountErrorCode) {
    super(code);
  }
}
