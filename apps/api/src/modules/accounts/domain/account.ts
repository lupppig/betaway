export interface Account {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  /** What other players see, unless the user shows their name in a room. */
  alias: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
}

/**
 * What the server needs to name a user to others. The username and display name never leave
 * the server unless `publicName` is told the user chose to show them.
 */
export type PublicProfile = Pick<Account, 'id' | 'username' | 'displayName' | 'alias'>;

/**
 * The name other users see: the alias, or the display name or username where the user chose to
 * show it, which is only ever in a room.
 */
export function publicName(profile: PublicProfile, nameShown = false): string {
  return nameShown ? (profile.displayName ?? profile.username) : profile.alias;
}

export type TokenPurpose = 'VERIFY_EMAIL' | 'RESET_PASSWORD';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export const SESSION_LIFETIME_MS = 14 * DAY;
export const TOKEN_LIFETIME_MS: Record<TokenPurpose, number> = {
  VERIFY_EMAIL: DAY,
  RESET_PASSWORD: 30 * MINUTE,
};
