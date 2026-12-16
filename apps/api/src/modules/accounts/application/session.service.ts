import { Inject, Injectable } from '@nestjs/common';
import type { SignInInput } from '@betaway/contracts';
import { ENV, type Env } from '../../../config/env.js';
import { AccountError } from '../domain/account-error.js';
import { SESSION_LIFETIME_MS, type Account } from '../domain/account.js';
import { createSecretToken, hashSecretToken } from '../domain/secret-token.js';
import { AccountRepository } from './account.repository.js';
import { PasswordHasher } from './password-hasher.js';

export interface StartedSession {
  account: Account;
  token: string;
  expiresAt: Date;
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(AccountRepository) private readonly accounts: AccountRepository,
    @Inject(PasswordHasher) private readonly passwords: PasswordHasher,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async signIn({ email, password }: SignInInput): Promise<StartedSession> {
    const account = await this.accounts.findByEmail(email);
    const matches = await this.passwords.verify(account?.passwordHash ?? null, password);
    if (!account || !matches) throw new AccountError('INVALID_CREDENTIALS');
    // Only someone who knows the password learns that the email is unverified.
    if (!account.emailVerifiedAt && this.env.EMAIL_VERIFICATION === 'required') {
      throw new AccountError('EMAIL_NOT_VERIFIED');
    }

    const { token, tokenHash } = createSecretToken();
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    if (!(await this.accounts.createSession(account, { tokenHash, expiresAt }))) {
      throw new AccountError('INVALID_CREDENTIALS');
    }
    return { account, token, expiresAt };
  }

  async authenticate(token: string): Promise<Account | null> {
    return this.accounts.findBySession(hashSecretToken(token));
  }

  async signOut(token: string): Promise<void> {
    await this.accounts.deleteSession(hashSecretToken(token));
  }
}
