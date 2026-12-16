import { Inject, Injectable } from '@nestjs/common';
import type { UpdateProfileInput } from '@betaway/contracts';
import type { Account } from '../domain/account.js';
import { AccountRepository } from './account.repository.js';

@Injectable()
export class ProfileService {
  constructor(@Inject(AccountRepository) private readonly accounts: AccountRepository) {}

  async update(accountId: string, { displayName }: UpdateProfileInput): Promise<Account> {
    return this.accounts.updateDisplayName(accountId, displayName || null);
  }
}
