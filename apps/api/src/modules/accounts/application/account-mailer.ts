import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../../../config/env.js';
import { Mailer } from '../../../infrastructure/mail/mailer.js';
import { TOKEN_LIFETIME_MS, type Account, type TokenPurpose } from '../domain/account.js';
import { createSecretToken } from '../domain/secret-token.js';
import { AccountRepository } from './account.repository.js';

@Injectable()
export class AccountMailer {
  private readonly logger = new Logger(AccountMailer.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(AccountRepository) private readonly accounts: AccountRepository,
  ) {}

  /**
   * Runs email work without making the response wait, so response time does not reveal
   * whether an account exists. A failure is logged, and the user can request another email.
   */
  inBackground(work: () => Promise<void>): void {
    work().catch((error: unknown) => {
      // SMTP error messages can contain addresses, so only the type is logged.
      const { name, code } = error as { name?: string; code?: string };
      this.logger.error(`Account email failed: ${name ?? 'unknown'} ${code ?? ''}`.trim());
    });
  }

  async sendVerification(account: Account): Promise<void> {
    const link = await this.createLink(account, 'VERIFY_EMAIL', '/verify-email');
    await this.mailer.send({
      to: account.email,
      subject: 'Confirm your email for Betaway',
      text: `Confirm your email address to finish creating your Betaway account:\n\n${link}\n\nThe link works for 24 hours. If you did not create an account, ignore this email.`,
    });
  }

  async sendPasswordReset(account: Account): Promise<void> {
    const link = await this.createLink(account, 'RESET_PASSWORD', '/reset-password');
    await this.mailer.send({
      to: account.email,
      subject: 'Reset your Betaway password',
      text: `Choose a new Betaway password:\n\n${link}\n\nThe link works for 30 minutes. If you did not ask for this, ignore this email. Your password has not changed.`,
    });
  }

  async sendAlreadyRegistered(account: Account): Promise<void> {
    await this.mailer.send({
      to: account.email,
      subject: 'You already have a Betaway account',
      text: `Someone tried to create a Betaway account with this email address, but one already exists.\n\nSign in: ${this.env.WEB_ORIGIN}/sign-in\nForgot your password, or did not create the account? Set a new password: ${this.env.WEB_ORIGIN}/forgot-password\n\nIf this was not you, no action is needed.`,
    });
  }

  private async createLink(account: Account, purpose: TokenPurpose, path: string): Promise<string> {
    const { token, tokenHash } = createSecretToken();
    const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS[purpose]);
    await this.accounts.saveToken(account.id, purpose, { tokenHash, expiresAt });
    return `${this.env.WEB_ORIGIN}${path}?token=${token}`;
  }
}
