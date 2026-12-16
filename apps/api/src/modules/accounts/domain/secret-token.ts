import { createHash, randomBytes } from 'node:crypto';

/** A random value given to the user. Only its hash is stored. */
export function createSecretToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashSecretToken(token) };
}

/** A fast hash is enough here: the input has 256 random bits, so it cannot be guessed. */
export function hashSecretToken(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}
