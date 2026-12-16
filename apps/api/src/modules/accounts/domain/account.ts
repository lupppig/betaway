export interface Account {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

/** The part of an account that other users may see. */
export type PublicProfile = Pick<Account, 'id' | 'username' | 'displayName'>;

export type TokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const SESSION_LIFETIME_MS = 14 * DAY;
export const TOKEN_LIFETIME_MS: Record<TokenPurpose, number> = {
  VERIFY_EMAIL: DAY,
  RESET_PASSWORD: 30 * MINUTE,
};
