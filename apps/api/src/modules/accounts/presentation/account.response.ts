import type { AccountResponse } from '@betaway/contracts';
import type { Account } from '../domain/account.js';

/** Lists each field explicitly so that internal ones, such as the password hash, cannot leak. */
export function toAccountResponse(account: Account): AccountResponse {
  return {
    id: account.id,
    email: account.email,
    username: account.username,
    displayName: account.displayName,
    alias: account.alias,
    createdAt: account.createdAt.toISOString(),
  };
}
