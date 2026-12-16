import type { Account, PublicProfile, TokenPurpose } from '../domain/account.js';

export interface NewAccount {
  email: string;
  username: string;
  passwordHash: string;
}

export interface StoredToken {
  tokenHash: string;
  expiresAt: Date;
}

export abstract class AccountRepository {
  abstract usernameExists(username: string): Promise<boolean>;
  abstract findByEmail(email: string): Promise<Account | null>;
  /** Returns null, changing nothing, if the email or username is already in use. */
  abstract create(account: NewAccount): Promise<Account | null>;
  abstract updateDisplayName(id: string, displayName: string | null): Promise<Account>;

  /** Replaces any earlier token with the same purpose. */
  abstract saveToken(userId: string, purpose: TokenPurpose, token: StoredToken): Promise<void>;
  /** Uses up the token and verifies the email. Returns false if the token is not valid. */
  abstract verifyEmail(tokenHash: string): Promise<boolean>;
  /**
   * Uses up the token, sets the password and ends every session. Also verifies the email,
   * since the link proves control of the inbox. Returns false if the token is not valid.
   */
  abstract resetPassword(tokenHash: string, passwordHash: string): Promise<boolean>;

  /**
   * Returns false if the password changed after it was checked. Without this, a sign-in
   * racing a password reset could leave a session open for the old password.
   */
  abstract createSession(account: Account, session: StoredToken): Promise<boolean>;
  abstract findBySession(tokenHash: string): Promise<Account | null>;
  abstract deleteSession(tokenHash: string): Promise<void>;
  abstract findPublicProfiles(ids: string[]): Promise<PublicProfile[]>;
}
