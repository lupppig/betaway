import { Inject, Injectable } from '@nestjs/common';
import type { RegisterInput } from '@betaway/contracts';
import { AccountError } from '../domain/account-error.js';
import { hashSecretToken } from '../domain/secret-token.js';
import { AccountMailer } from './account-mailer.js';
import { AccountRepository } from './account.repository.js';
import { PasswordHasher } from './password-hasher.js';

@Injectable()
export class RegistrationService {
  constructor(
    @Inject(AccountRepository) private readonly accounts: AccountRepository,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
    @Inject(AccountMailer) private readonly mailer: AccountMailer,
  ) {}

  /**
   * Gives the same answer whether or not the email is registered, and tells only the
   * inbox owner. Usernames are public, so a taken one is reported, and reported first:
   * otherwise the answer would depend on whether the email exists.
   */
  async register({ email, username, password }: RegisterInput): Promise<void> {
    if (await this.accounts.usernameExists(username)) throw new AccountError('USERNAME_TAKEN');

    const passwordHash = await this.passwords.hash(password);
    const created = await this.accounts.create({ email, username, passwordHash });
    if (created) {
      this.mailer.inBackground(() => this.mailer.sendVerification(created));
      return;
    }

    const existing = await this.accounts.findByEmail(email);
    // The username was taken by someone else between the check and the insert.
    if (!existing) throw new AccountError('USERNAME_TAKEN');
    this.mailer.inBackground(() => this.mailer.sendAlreadyRegistered(existing));
  }

  requestVerification(email: string): void {
    this.mailer.inBackground(async () => {
      const account = await this.accounts.findByEmail(email);
      if (account && !account.emailVerifiedAt) await this.mailer.sendVerification(account);
    });
  }

  async verifyEmail(token: string): Promise<void> {
    if (!(await this.accounts.verifyEmail(hashSecretToken(token)))) {
      throw new AccountError('INVALID_OR_EXPIRED_LINK');
    }
  }
}
