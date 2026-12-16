import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { PasswordHasher } from '../application/password-hasher.js';

/** Uses the library defaults: Argon2id with 19 MiB, 2 passes and 1 lane, as OWASP advises. */
@Injectable()
export class Argon2PasswordHasher extends PasswordHasher {
  private readonly unusedHash = hash('no account has this password');

  async hash(password: string): Promise<string> {
    return hash(password);
  }

  async verify(storedHash: string | null, password: string): Promise<boolean> {
    const matches = await verify(storedHash ?? (await this.unusedHash), password);
    return storedHash !== null && matches;
  }
}
