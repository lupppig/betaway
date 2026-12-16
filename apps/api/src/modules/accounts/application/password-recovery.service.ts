import { Inject, Injectable } from '@nestjs/common';
import type { ResetPasswordInput } from '@betaway/contracts';
import { AccountError } from '../domain/account-error.js';
import { hashSecretToken } from '../domain/secret-token.js';
import { AccountMailer } from './account-mailer.js';
import { AccountRepository } from './account.repository.js';
import { PasswordHasher } from './password-hasher.js';

@Injectable()
export class PasswordRecoveryService {
  constructor(
    @Inject(AccountRepository) private readonly accounts: AccountRepository,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
    @Inject(AccountMailer) private readonly mailer: AccountMailer,
  ) {}

  requestReset(email: string): void {
    this.mailer.inBackground(async () => {
      const account = await this.accounts.findByEmail(email);
      if (account) await this.mailer.sendPasswordReset(account);
    });
  }

  async resetPassword({ token, password }: ResetPasswordInput): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    if (!(await this.accounts.resetPassword(hashSecretToken(token), passwordHash))) {
      throw new AccountError('INVALID_OR_EXPIRED_LINK');
    }
  }
}
