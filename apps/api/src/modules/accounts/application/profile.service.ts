import { Inject, Injectable } from '@nestjs/common';
import type { UpdateProfileInput } from '@betaway/contracts';
import type { Account, PublicProfile } from '../domain/account.js';
import { AccountRepository } from './account.repository.js';

@Injectable()
export class ProfileService {
  constructor(@Inject(AccountRepository) private readonly accounts: AccountRepository) {}

  async update(accountId: string, { displayName }: UpdateProfileInput): Promise<Account> {
    return this.accounts.updateDisplayName(accountId, displayName || null);
  }

  /** What other users may see about these accounts, in one query. */
  async findPublic(accountIds: string[]): Promise<Map<string, PublicProfile>> {
    const profiles = await this.accounts.findPublicProfiles(accountIds);
    return new Map(profiles.map((profile) => [profile.id, profile]));
  }
}
